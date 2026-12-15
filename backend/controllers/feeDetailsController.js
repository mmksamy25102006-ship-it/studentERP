const Fee = require("../models/Fee");
const Student = require("../models/Student");
const FacultySubject = require("../models/FacultySubject");

const clean = (value) => String(value ?? "").trim();
const upper = (value) => clean(value).toUpperCase();
const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const equalsIgnoreCase = (value) =>
  new RegExp(`^${escapeRegex(clean(value))}$`, "i");

const SEMESTER_ALIASES = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
};

const semesterNumber = (value) => {
  const text = upper(value)
    .replace(/SEMESTER/g, "")
    .replace(/SEM/g, "")
    .trim();

  if (SEMESTER_ALIASES[text]) {
    return SEMESTER_ALIASES[text];
  }

  const arabic = text.match(/\d+/);

  return arabic ? Number(arabic[0]) : 0;
};

const semesterLabel = (value) => {
  const number = semesterNumber(value);

  if (!number) {
    return clean(value);
  }

  return `Semester ${number}`;
};

const yearLabel = (value) => {
  const text = upper(value).replace(/YEAR/g, "").trim();

  if (!text) {
    return "";
  }

  return `${text} Year`;
};

const amount = (value) => {
  const number = Number(value);

  return Number.isFinite(number) && number > 0 ? number : 0;
};

const feeStatus = (fee) => {
  if (fee.status) {
    return fee.status;
  }

  const total = clean(fee.totalFee) === "" ? 0 : Number(fee.totalFee);
  const paid = clean(fee.paidFee) === "" ? 0 : Number(fee.paidFee);
  const pending = Math.max(total - paid, 0);

  if (pending === 0) {
    return "Paid";
  }

  return paid > 0 ? "Partial" : "Unpaid";
};

const studentKey = (value) => upper(value).replace(/[^A-Z0-9]/g, "");

const shapeRecord = (fee, student) => {
  const total = amount(fee.totalFee);
  const paid = Math.min(amount(fee.paidFee), total);
  const pending = Math.max(
    amount(fee.pendingFee),
    Math.max(total - paid, 0)
  );

  return {
    _id: fee._id,
    studentName: student?.name || fee.name || "Unknown",
    regNo: fee.regNo,
    department: student?.department || fee.department || "",
    year: student?.year || "",
    semester: semesterLabel(fee.semester),
    totalFee: total,
    paidFee: paid,
    pendingFee: pending,
    status: feeStatus(fee),
  };
};

const summaryFor = (records) => {
  return records.reduce(
    (summary, record) => {
      summary.studentCount += 1;
      summary.totalFee += record.totalFee;
      summary.paidFee += record.paidFee;
      summary.pendingFee += record.pendingFee;

      if (record.pendingFee > 0) {
        summary.pendingStudents += 1;
      }

      return summary;
    },
    {
      studentCount: 0,
      pendingStudents: 0,
      totalFee: 0,
      paidFee: 0,
      pendingFee: 0,
    }
  );
};

const collect = async (fees) => {
  const keys = [
    ...new Set(fees.map((fee) => studentKey(fee.regNo)).filter(Boolean)),
  ];

  if (keys.length === 0) {
    return [];
  }

  const students = await Student.find({
    studentId: { $in: keys.map((key) => equalsIgnoreCase(key)) },
  })
    .select("studentId name department year")
    .lean();

  const studentsByKey = new Map(
    students.map((student) => [studentKey(student.studentId), student])
  );

  return fees
    .filter((fee) => studentsByKey.has(studentKey(fee.regNo)))
    .map((fee) => shapeRecord(fee, studentsByKey.get(studentKey(fee.regNo))));
};

const applyFilters = (records, query) => {
  const search = clean(query.search).toLowerCase();
  const year = upper(query.year).replace(/YEAR/g, "").trim();
  const semester = semesterNumber(query.semester);
  const status = clean(query.status).toLowerCase();

  return records.filter((record) => {
    if (
      search &&
      ![
        record.studentName,
        record.regNo,
        record.department,
        record.year,
        record.semester,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search)
    ) {
      return false;
    }

    if (year && upper(record.year) !== year) {
      return false;
    }

    if (semester && semesterNumber(record.semester) !== semester) {
      return false;
    }

    if (status && record.status.toLowerCase() !== status) {
      return false;
    }

    return true;
  });
};

const optionsFrom = (records) => {
  const years = [
    ...new Set(records.map((record) => record.year).filter(Boolean)),
  ].sort((a, b) => ["I", "II", "III", "IV"].indexOf(a) - ["I", "II", "III", "IV"].indexOf(b));

  const semesters = [
    ...new Set(
      records
        .map((record) => semesterNumber(record.semester))
        .filter(Boolean)
    ),
  ].sort((a, b) => a - b);

  return {
    years: years.map(yearLabel),
    semesters: semesters.map((number) => `Semester ${number}`),
    statuses: ["Paid", "Partial", "Unpaid"],
  };
};

const getAssignedClassOptions = (assignments) => {
  const pairs = [
    ...new Map(
      assignments
        .filter((item) => clean(item.department) && clean(item.year))
        .map((item) => [
          `${upper(item.department)}|${upper(item.year)}`,
          {
            department: upper(item.department),
            year: upper(item.year).replace(/YEAR/g, "").trim(),
          },
        ])
    ).values(),
  ];

  return pairs.map((item) => ({
    ...item,
    label: `${item.department} / ${yearLabel(item.year)}`,
  }));
};

const getFacultyPendingFees = async (req, res) => {
  try {
    if (req.user.role !== "faculty") {
      return res.status(403).json({
        success: false,
        message: "Faculty access only.",
      });
    }

    const facultyId = clean(req.user.facultyId);

    if (!facultyId) {
      return res.status(403).json({
        success: false,
        message:
          "Your account has no faculty ID. Contact the admin.",
      });
    }

    const assignments = await FacultySubject.find({
      facultyId: equalsIgnoreCase(facultyId),
      isActive: true,
    })
      .select("department year semester section subject")
      .lean();

    const classes = getAssignedClassOptions(assignments);

    if (classes.length === 0) {
      return res.status(200).json({
        success: true,
        records: [],
        totals: summaryFor([]),
        options: {
          years: [],
          semesters: [],
          statuses: ["Paid", "Partial", "Unpaid"],
          classes: [],
        },
        scope: "faculty",
        message:
          "No active classes are assigned to your faculty account.",
      });
    }

    const studentFilter = {
      $or: classes.map((item) => ({
        department: equalsIgnoreCase(item.department),
        year: item.year,
      })),
    };

    const scopedStudents = await Student.find(studentFilter)
      .select("studentId")
      .lean();

    const scopedIds = [
      ...new Set(scopedStudents.map((student) => studentKey(student.studentId))),
    ];

    if (scopedIds.length === 0) {
      return res.status(200).json({
        success: true,
        records: [],
        totals: summaryFor([]),
        options: {
          years: classes
            .map((item) => yearLabel(item.year))
            .filter((value, index, values) => values.indexOf(value) === index),
          semesters: [
            ...new Set(
              assignments
                .map((item) => semesterNumber(item.semester))
                .filter(Boolean)
            ),
          ].sort((a, b) => a - b).map((number) => `Semester ${number}`),
          statuses: ["Paid", "Partial", "Unpaid"],
          classes: classes.map((item) => item.label),
        },
        scope: "faculty",
        assignedClasses: classes.length,
      });
    }

    const fees = await Fee.find({
      regNo: { $in: scopedIds.map((key) => equalsIgnoreCase(key)) },
    }).lean();

    const allRecords = await collect(fees);
    const records = applyFilters(allRecords, req.query);

    return res.status(200).json({
      success: true,
      records,
      totals: summaryFor(records),
      options: {
        ...optionsFrom(allRecords),
        classes: classes.map((item) => item.label),
      },
      scope: "faculty",
      assignedClasses: classes.length,
    });
  } catch (error) {
    console.error("Faculty Pending Fee Details Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load pending fee details",
    });
  }
};

const getDepartmentPendingFees = async (req, res) => {
  try {
    if (
      req.user.role !== "faculty" ||
      req.user.isHod !== true
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Head of Department access only.",
      });
    }

    const department = clean(req.user.department);

    if (!department) {
      return res.status(400).json({
        success: false,
        message:
          "Your account has no department set. Contact the admin.",
      });
    }

    const scopedStudents = await Student.find({
      department: equalsIgnoreCase(department),
    })
      .select("studentId")
      .lean();

    const scopedIds = [
      ...new Set(scopedStudents.map((student) => studentKey(student.studentId))),
    ];

    if (scopedIds.length === 0) {
      return res.status(200).json({
        success: true,
        records: [],
        totals: summaryFor([]),
        options: {
          years: [],
          semesters: [],
          statuses: ["Paid", "Partial", "Unpaid"],
        },
        scope: "department",
        department,
      });
    }

    const fees = await Fee.find({
      regNo: { $in: scopedIds.map((key) => equalsIgnoreCase(key)) },
    }).lean();

    const allRecords = await collect(fees);
    const records = applyFilters(allRecords, req.query);

    return res.status(200).json({
      success: true,
      records,
      totals: summaryFor(records),
      options: optionsFrom(allRecords),
      scope: "department",
      department,
    });
  } catch (error) {
    console.error("Department Pending Fee Details Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load department fee details",
    });
  }
};

const getScopedFeeRegNos = async (user) => {
  if (user.role === "admin") {
    return null;
  }

  if (user.role === "student") {
    const studentId = studentKey(user.studentId);

    if (!studentId) {
      return [];
    }

    return [equalsIgnoreCase(studentId)];
  }

  if (user.role !== "faculty") {
    return [];
  }

  if (user.isHod === true) {
    const department = clean(user.department);

    if (!department) {
      return [];
    }

    const students = await Student.find({
      department: equalsIgnoreCase(department),
    })
      .select("studentId")
      .lean();

    return [
      ...new Set(students.map((student) => studentKey(student.studentId))),
    ].map((key) => equalsIgnoreCase(key));
  }

  const facultyId = clean(user.facultyId);

  if (!facultyId) {
    return [];
  }

  const assignments = await FacultySubject.find({
    facultyId: equalsIgnoreCase(facultyId),
    isActive: true,
  })
    .select("department year semester section subject")
    .lean();

  const classes = getAssignedClassOptions(assignments);

  if (classes.length === 0) {
    return [];
  }

  const students = await Student.find({
    $or: classes.map((item) => ({
      department: equalsIgnoreCase(item.department),
      year: item.year,
    })),
  })
    .select("studentId")
    .lean();

  return [
    ...new Set(students.map((student) => studentKey(student.studentId))),
  ].map((key) => equalsIgnoreCase(key));
};

module.exports = {
  getFacultyPendingFees,
  getDepartmentPendingFees,
  getScopedFeeRegNos,
};
