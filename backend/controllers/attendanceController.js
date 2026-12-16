const Attendance = require("../models/Attendance");
const FacultySubject = require("../models/FacultySubject");

const normalize = (value) => String(value ?? "").trim();
const normalizeId = (value) => normalize(value).toUpperCase();
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const equalsIgnoreCase = (value) =>
  new RegExp(`^${escapeRegex(normalize(value))}$`, "i");

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const isValidDateString = (value) => {
  const date = normalize(value);
  if (!DATE_RE.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  const back = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
  return back === date;
};

const getMonthRange = (monthValue) => {
  const month = normalize(monthValue);
  const match = month.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return null;
  const start = new Date(year, monthIndex, 1);
  if (start.getFullYear() !== year || start.getMonth() !== monthIndex) return null;
  const end = new Date(year, monthIndex + 1, 0);
  const from = `${year}-${String(monthIndex + 1).padStart(2, "0")}-01`;
  const to = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
  return { month: `${year}-${String(monthIndex + 1).padStart(2, "0")}`, from, to };
};

const getAuthFacultyId = (req) => normalizeId(req.user?.facultyId);

const buildContext = (source = {}) => ({
  semester: normalize(source.semester),
  section: normalize(source.section),
  department: normalize(source.department),
  year: normalize(source.year),
});

const hasContextValue = (context = {}) =>
  Boolean(context.semester || context.section || context.department || context.year);

const contextMatches = (record = {}, assignmentContext = {}) => {
  const recordContext = buildContext(record);
  if (!hasContextValue(recordContext)) return true; // legacy record
  if (assignmentContext.semester && recordContext.semester && normalize(recordContext.semester) !== normalize(assignmentContext.semester)) return false;
  if (assignmentContext.section && recordContext.section && normalizeId(recordContext.section) !== normalizeId(assignmentContext.section)) return false;
  if (assignmentContext.department && recordContext.department && normalizeId(recordContext.department) !== normalizeId(assignmentContext.department)) return false;
  if (assignmentContext.year && recordContext.year && normalizeId(recordContext.year) !== normalizeId(assignmentContext.year)) return false;
  return true;
};

const resolveAuthorizedAssignment = async (req, source = {}) => {
  const assignmentId = normalize(source.assignmentId);
  const subject = normalize(source.subject);
  const semester = normalize(source.semester);
  const section = normalize(source.section);
  const department = normalize(source.department);
  const year = normalize(source.year);

  const isFaculty = req.user?.role === "faculty";
  const isAdmin = req.user?.role === "admin";
  const authFacultyId = getAuthFacultyId(req);

  if (isFaculty && !authFacultyId) {
    return { error: { status: 403, message: "Your account has no faculty ID. Contact the admin." } };
  }

  let assignment = null;

  if (assignmentId) {
    if (!/^[a-fA-F0-9]{24}$/.test(assignmentId)) {
      return { error: { status: 400, message: "Invalid assignment ID." } };
    }
    assignment = await FacultySubject.findById(assignmentId).lean();
    if (!assignment || assignment.isActive === false) {
      return { error: { status: 404, message: "Faculty subject assignment not found." } };
    }
    if (isFaculty && normalizeId(assignment.facultyId) !== authFacultyId) {
      return { error: { status: 403, message: "You can only access your own assignments." } };
    }
  } else {
    if (!subject) {
      return { error: { status: 400, message: "Subject is required." } };
    }

    const filter = {
      isActive: true,
      subject: equalsIgnoreCase(subject),
    };

    if (isFaculty) {
      filter.facultyId = new RegExp(`^${escapeRegex(authFacultyId)}$`, "i");
    } else if (isAdmin) {
      const requestedFacultyId = normalizeId(source.facultyId);
      if (requestedFacultyId) {
        filter.facultyId = new RegExp(`^${escapeRegex(requestedFacultyId)}$`, "i");
      }
    } else {
      return { error: { status: 403, message: "Faculty access only." } };
    }

    if (semester) filter.semester = semester;
    if (section) filter.section = equalsIgnoreCase(section);
    if (department) filter.department = equalsIgnoreCase(department);
    if (year) filter.year = year;

    const matches = await FacultySubject.find(filter).sort({ updatedAt: -1 }).lean();

    if (matches.length === 0) {
      return { error: { status: 403, message: "No active faculty assignment found for the selected subject." } };
    }

    const authOrRequested = isFaculty ? authFacultyId : normalizeId(source.facultyId);
    const narrowed = authOrRequested
      ? matches.filter((m) => normalizeId(m.facultyId) === authOrRequested)
      : matches;

    const pool = narrowed.length > 0 ? narrowed : matches;

    if (pool.length > 1 && !(semester && (section || department || year))) {
      return {
        error: {
          status: 400,
          message: "Multiple assignments match this subject. Please select the specific class/section/semester assignment.",
        },
      };
    }

    assignment = pool[0];
  }

  const resolvedFacultyId = isFaculty ? authFacultyId : normalizeId(assignment.facultyId);
  if (isFaculty && normalizeId(assignment.facultyId) !== resolvedFacultyId) {
    return { error: { status: 403, message: "You can only access your own assignments." } };
  }

  return {
    assignment,
    scopedFacultyId: resolvedFacultyId,
    context: {
      subject: normalize(assignment.subject),
      semester: normalize(assignment.semester),
      section: normalize(assignment.section),
      department: normalize(assignment.department),
      year: normalize(assignment.year),
    },
  };
};

/* =========================================================
   GET ALL ATTENDANCE
   GET /api/attendance
========================================================= */

const getAllAttendance = async (req, res) => {
  try {
    const attendance = await Attendance.find({})
      .sort({
        date: -1,
        period: 1,
        createdAt: -1,
      })
      .lean();

    return res.status(200).json({
      success: true,
      attendance,
    });
  } catch (error) {
    console.error(
      "Get All Attendance Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to load attendance.",
    });
  }
};


/* =========================================================
   GET STUDENT ATTENDANCE
   GET /api/attendance/student/:studentId
========================================================= */

const getStudentAttendance = async (
  req,
  res
) => {
  try {
    const { studentId } = req.params;

    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: "Student ID is required.",
      });
    }

    const attendance =
      await Attendance.find({
        $or: [
          { studentId: studentId },
          { rollNo: studentId },
        ],
      })
        .sort({
          date: -1,
          period: 1,
          createdAt: -1,
        })
        .lean();

    return res.status(200).json({
      success: true,
      attendance,
    });
  } catch (error) {
    console.error(
      "Get Student Attendance Error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to load student attendance.",
    });
  }
};


/* =========================================================
   CREATE / UPDATE ATTENDANCE
   POST /api/attendance

   Attendance identity:

   studentId
   +
   date
   +
   period
   +
   subject

========================================================= */

const createAttendance = async (
  req,
  res
) => {
  try {
    const {
      studentId,
      rollNo,
      name,
      subject,
      date,
      period,
      status,
      markedBy,
      facultyId,
      semester,
      section,
      department,
      year,
    } = req.body;


    /* ==========================================
       VALIDATION
    ========================================== */

    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: "Student ID is required.",
      });
    }

    if (!date) {
      return res.status(400).json({
        success: false,
        message: "Attendance date is required.",
      });
    }

    if (!subject || !subject.trim()) {
      return res.status(400).json({
        success: false,
        message: "Subject is required.",
      });
    }

    if (
      period === undefined ||
      period === null ||
      period === ""
    ) {
      return res.status(400).json({
        success: false,
        message: "Period is required.",
      });
    }

    const numericPeriod = Number(period);

    if (
      !Number.isInteger(numericPeriod) ||
      numericPeriod < 1
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Period must be a valid number greater than 0.",
      });
    }

    if (
      status !== "Present" &&
      status !== "Absent"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Status must be Present or Absent.",
      });
    }


    /* ==========================================
       CLEAN VALUES
    ========================================== */

    const cleanStudentId =
      String(studentId).trim();

    const cleanSubject =
      String(subject).trim();

    const cleanDate =
      String(date).trim();

    const cleanRollNo =
      String(
        rollNo || studentId
      ).trim();

    const cleanName =
      String(name || "").trim();

    const cleanMarkedBy =
      String(markedBy || "").trim();

    const isFaculty = req.user?.role === "faculty";
    const authFacultyId = getAuthFacultyId(req);

    if (isFaculty && !authFacultyId) {
      return res.status(403).json({
        success: false,
        message: "Your account has no faculty ID. Contact the admin.",
      });
    }

    // Never trust client-provided facultyId for faculty users.
    const cleanFacultyId = isFaculty
      ? authFacultyId
      : normalizeId(facultyId) || authFacultyId;

    const cleanSemester = normalize(semester);
    const cleanSection = normalize(section);
    const cleanDepartment = normalize(department);
    const cleanYear = normalize(year);


    /* ==========================================
       FIND EXISTING RECORD

       Example:

       STU001
       2026-09-06
       Period 5
       Mathematics

       If this exact record already exists,
       update it instead of creating duplicate.
    ========================================== */

    const existingAttendance =
      await Attendance.findOne({
        studentId: cleanStudentId,
        date: cleanDate,
        period: numericPeriod,
        subject: cleanSubject,
      });


    /* ==========================================
       UPDATE EXISTING ATTENDANCE
    ========================================== */

    if (existingAttendance) {
      existingAttendance.rollNo =
        cleanRollNo;

      existingAttendance.name =
        cleanName;

      existingAttendance.status =
        status;

      existingAttendance.markedBy =
        cleanMarkedBy;

      existingAttendance.facultyId =
        cleanFacultyId;

      if (cleanSemester) existingAttendance.semester = cleanSemester;
      if (cleanSection) existingAttendance.section = cleanSection;
      if (cleanDepartment) existingAttendance.department = cleanDepartment;
      if (cleanYear) existingAttendance.year = cleanYear;

      await existingAttendance.save();

      return res.status(200).json({
        success: true,
        message:
          "Attendance updated successfully.",
        attendance: existingAttendance,
      });
    }


    /* ==========================================
       CREATE NEW ATTENDANCE
    ========================================== */

    const attendance =
      await Attendance.create({
        studentId: cleanStudentId,

        rollNo: cleanRollNo,

        name: cleanName,

        subject: cleanSubject,

        date: cleanDate,

        period: numericPeriod,

        status,

        markedBy: cleanMarkedBy,

        facultyId: cleanFacultyId,

        semester: cleanSemester,

        section: cleanSection,

        department: cleanDepartment,

        year: cleanYear,
      });


    return res.status(201).json({
      success: true,
      message:
        "Attendance saved successfully.",
      attendance,
    });

  } catch (error) {
    console.error(
      "Create Attendance Error:",
      error
    );


    /* ==========================================
       DUPLICATE KEY PROTECTION

       This can happen if two requests try
       to create the same attendance record.
    ========================================== */

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "Attendance already exists for this student, date, period and subject.",
      });
    }


    return res.status(500).json({
      success: false,
      message:
        "Unable to save attendance.",
    });
  }
};


/* =========================================================
   GET ATTENDANCE CALENDAR (MONTH SUMMARY)
   GET /api/attendance/calendar
   Query: month=YYYY-MM, subject, semester/section/department/year/assignmentId
========================================================= */

const getAttendanceCalendar = async (req, res) => {
  try {
    const range = getMonthRange(req.query.month);
    if (!range) {
      return res.status(400).json({
        success: false,
        message: "A valid month (YYYY-MM) is required.",
      });
    }

    const resolved = await resolveAuthorizedAssignment(req, req.query);
    if (resolved.error) {
      return res.status(resolved.error.status).json({
        success: false,
        message: resolved.error.message,
      });
    }

    const { assignment, scopedFacultyId, context } = resolved;

    const records = await Attendance.find({
      facultyId: new RegExp(`^${escapeRegex(scopedFacultyId)}$`, "i"),
      subject: equalsIgnoreCase(context.subject),
      date: { $gte: range.from, $lte: range.to },
    })
      .select("date status period subject facultyId semester section department year")
      .lean();

    const days = {};

    records.forEach((record) => {
      if (!contextMatches(record, context)) return;

      const date = normalize(record.date);
      if (!date) return;

      if (!days[date]) {
        days[date] = {
          recorded: true,
          totalMarked: 0,
          present: 0,
          absent: 0,
          periods: [],
        };
      }

      days[date].totalMarked += 1;
      if (String(record.status).toLowerCase() === "present") {
        days[date].present += 1;
      } else if (String(record.status).toLowerCase() === "absent") {
        days[date].absent += 1;
      }

      const period = Number(record.period);
      if (Number.isFinite(period) && !days[date].periods.includes(period)) {
        days[date].periods.push(period);
      }
    });

    Object.values(days).forEach((day) => day.periods.sort((a, b) => a - b));

    return res.status(200).json({
      success: true,
      month: range.month,
      from: range.from,
      to: range.to,
      assignment: {
        _id: String(assignment._id),
        facultyId: normalizeId(assignment.facultyId),
        facultyName: normalize(assignment.facultyName),
        subject: context.subject,
        semester: context.semester,
        section: context.section,
        department: context.department,
        year: context.year,
      },
      days,
    });
  } catch (error) {
    console.error("Get Attendance Calendar Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load attendance calendar.",
    });
  }
};


/* =========================================================
   GET ATTENDANCE DAY DETAILS
   GET /api/attendance/day
   Query: date=YYYY-MM-DD, subject, semester/section/department/year/assignmentId
========================================================= */

const getAttendanceDayDetails = async (req, res) => {
  try {
    const date = normalize(req.query.date);
    if (!isValidDateString(date)) {
      return res.status(400).json({
        success: false,
        message: "A valid date (YYYY-MM-DD) is required.",
      });
    }

    const resolved = await resolveAuthorizedAssignment(req, req.query);
    if (resolved.error) {
      return res.status(resolved.error.status).json({
        success: false,
        message: resolved.error.message,
      });
    }

    const { assignment, scopedFacultyId, context } = resolved;

    const records = await Attendance.find({
      facultyId: new RegExp(`^${escapeRegex(scopedFacultyId)}$`, "i"),
      subject: equalsIgnoreCase(context.subject),
      date,
    })
      .sort({ period: 1, studentId: 1, createdAt: 1 })
      .lean();

    const filtered = records.filter((record) => contextMatches(record, context));

    const summary = {
      totalMarked: filtered.length,
      present: filtered.filter((r) => String(r.status).toLowerCase() === "present").length,
      absent: filtered.filter((r) => String(r.status).toLowerCase() === "absent").length,
      periods: [...new Set(filtered.map((r) => Number(r.period)).filter((p) => Number.isFinite(p)))].sort((a, b) => a - b),
    };

    return res.status(200).json({
      success: true,
      date,
      assignment: {
        _id: String(assignment._id),
        facultyId: normalizeId(assignment.facultyId),
        facultyName: normalize(assignment.facultyName),
        subject: context.subject,
        semester: context.semester,
        section: context.section,
        department: context.department,
        year: context.year,
      },
      summary,
      attendance: filtered,
    });
  } catch (error) {
    console.error("Get Attendance Day Details Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load attendance details for the selected date.",
    });
  }
};


/* =========================================================
   EXPORT
========================================================= */

module.exports = {
  getAllAttendance,
  getStudentAttendance,
  createAttendance,
  getAttendanceCalendar,
  getAttendanceDayDetails,
};