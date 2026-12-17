const GeneralAttendance = require("../models/GeneralAttendance");
const Student = require("../models/Student");
const FacultySubject = require("../models/FacultySubject");


const normalize = (v) => String(v ?? "").trim();
const upper = (v) => normalize(v).toUpperCase();
const escapeRegex = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const eqi = (v) => new RegExp(`^${escapeRegex(normalize(v))}$`, "i");

const YEAR_VALUES = ["I", "II", "III", "IV"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const getAcademicYearOptions = () => {
  const now = new Date();
  const y = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  const fmt = (a) => `${a}-${String((a + 1) % 100).padStart(2, "0")}`;
  return [fmt(y - 1), fmt(y), fmt(y + 1)];
};

const parseSelectors = (src = {}) => {
  const department = upper(src.department);
  const academicYear = normalize(src.academicYear);
  const year = upper(src.year);
  const section = upper(src.section);
  const semester = normalize(src.semester);
  const subject = normalize(src.subject);
  const date = normalize(src.date);
  const periodRaw = src.period;
  const period = Number(periodRaw);
  return { department, academicYear, year, section, semester, subject, date, period, periodRaw };
};

const validateSelectors = ({ department, academicYear, year, section, semester, subject, date, period, periodRaw }, { requireDatePeriod = true } = {}) => {
  if (!department) return "Department is required.";
  if (!academicYear) return "Academic year is required.";
  if (!year || !YEAR_VALUES.includes(year)) return "Year must be one of I, II, III, IV.";
  if (section && !/^[A-Z0-9-]{1,10}$/.test(section)) return "Section is invalid.";
  if (!semester) return "Semester is required.";
  if (!subject) return "Subject is required.";
  if (requireDatePeriod) {
    if (!date || !DATE_RE.test(date) || Number.isNaN(new Date(`${date}T00:00:00`).getTime())) return "A valid date (YYYY-MM-DD) is required.";
    const real = new Date(`${date}T00:00:00`);
    const back = `${real.getFullYear()}-${String(real.getMonth() + 1).padStart(2, "0")}-${String(real.getDate()).padStart(2, "0")}`;
    if (back !== date) return "A valid date (YYYY-MM-DD) is required.";
    if (periodRaw === undefined || periodRaw === null || periodRaw === "") return "Period is required.";
    if (!Number.isInteger(period) || period < 1 || period > 12) return "Period must be a valid number between 1 and 12.";
  }
  return null;
};

const duplicateKey = (s) => ({
  department: s.department,
  academicYear: s.academicYear,
  year: s.year,
  section: s.section,
  semester: s.semester,
  subject: s.subject,
  date: s.date,
  period: s.period,
});

const buildRosterFilter = (s) => {
  const base = { department: s.department, year: s.year };
  if (s.section) {
    return { ...base, section: s.section };
  }
  return {
    ...base,
    $or: [{ section: "" }, { section: { $exists: false } }, { section: null }],
  };
};

const actorRoles = (user) => {
  const isFacultyUser = user.role === "faculty";
  return {
    isHod: isFacultyUser && user.isHod === true,
    isPrincipal: isFacultyUser && user.isPrincipal === true,
    isAdmin: user.role === "admin",
  };
};

const getSubmitterRole = (user) => {
  const roles = actorRoles(user);
  if (roles.isHod) return "hod";
  if (roles.isPrincipal) return "principal";
  if (roles.isAdmin) return "admin";
  return "faculty";
};

const enforceDepartmentScope = (req, selectors) => {
  const roles = actorRoles(req.user);

  if (!roles.isHod || roles.isPrincipal || roles.isAdmin) {
    return null;
  }

  const ownDepartment = upper(req.user.department);
  if (!ownDepartment) {
    return {
      status: 403,
      message: "Your HOD account has no department assigned.",
    };
  }

  if (selectors.department && selectors.department !== ownDepartment) {
    return {
      status: 403,
      message: "You can only access General Attendance for your own department.",
    };
  }

  selectors.department = ownDepartment;
  return null;
};

const scopedDepartmentForMeta = (req) => {
  const roles = actorRoles(req.user);
  if (!roles.isHod || roles.isPrincipal || roles.isAdmin) {
    return "";
  }
  const ownDepartment = upper(req.user.department);
  if (!ownDepartment) {
    return "__NO_DEPARTMENT__";
  }
  return ownDepartment;
};

const sessionAssignments = async (s) => {
  return FacultySubject.find({
    isActive: true,
    subject: eqi(s.subject),
    semester: s.semester,
    department: eqi(s.department),
    year: s.year,
  })
    .select("department year section semester subject facultyId facultyName")
    .lean();
};

const validateSectionConfiguration = (s, assignments) => {
  const configuredSections = [
    ...new Set(assignments.map((item) => upper(item.section))),
  ];
  const hasSectionedClasses = configuredSections.some((section) => section !== "");

  if (!assignments.length) {
    return null;
  }

  if (hasSectionedClasses && !s.section) {
    return "This class is configured with sections. Select a section instead of an unsectioned submission.";
  }

  if (s.section && !configuredSections.includes(s.section)) {
    return "The selected section is not configured for this department, year, semester and subject.";
  }

  return null;
};

const findAssignedFaculty = async (s, assignments = null) => {
  const list = assignments || (await sessionAssignments(s));
  const exact = list.find((item) => upper(item.section) === s.section);
  const fallback = list.find((item) => !item.section && !s.section);
  const assignment = exact || fallback || null;

  if (!assignment) return { assignedFacultyId: "", assignedFacultyName: "" };
  return {
    assignedFacultyId: normalize(assignment.facultyId),
    assignedFacultyName: normalize(assignment.facultyName),
  };
};

const shapeSubmission = (doc) => {
  const d = doc.toObject ? doc.toObject() : doc;
  return {
    _id: d._id,
    department: d.department,
    academicYear: d.academicYear,
    year: d.year,
    section: d.section || "",
    semester: d.semester,
    subject: d.subject,
    date: d.date,
    period: d.period,
    submittedBy: d.submittedBy || {},
    assignedFacultyId: d.assignedFacultyId || "",
    assignedFacultyName: d.assignedFacultyName || "",
    totalStudents: d.totalStudents,
    presentCount: d.presentCount,
    absentCount: d.absentCount,
    entries: d.entries || [],
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
};

const getMeta = async (req, res) => {
  try {
    const scopedDepartment = scopedDepartmentForMeta(req);
    if (scopedDepartment === "__NO_DEPARTMENT__") {
      return res.status(403).json({
        success: false,
        message: "Your HOD account has no department assigned.",
      });
    }

    const studentFilter = scopedDepartment ? { department: eqi(scopedDepartment) } : {};
    const assignmentFilter = scopedDepartment
      ? { isActive: true, department: eqi(scopedDepartment) }
      : { isActive: true };

    const [students, assignments] = await Promise.all([
      Student.find(studentFilter, "department year section").lean(),
      FacultySubject.find(
        assignmentFilter,
        "department year section semester subject facultyId facultyName"
      ).lean(),
    ]);

    const departments = scopedDepartment
      ? [upper(scopedDepartment)]
      : [...new Set(students.map((s) => upper(s.department)).filter(Boolean))].sort();

    const years = [
      ...new Set([
        ...students.map((s) => upper(s.year)).filter((y) => YEAR_VALUES.includes(y)),
        ...assignments.map((a) => upper(a.year)).filter((y) => YEAR_VALUES.includes(y)),
      ]),
    ].sort((a, b) => YEAR_VALUES.indexOf(a) - YEAR_VALUES.indexOf(b));

    const sections = [
      ...new Set([
        ...assignments.map((a) => upper(a.section)).filter(Boolean),
        ...students.map((s) => upper(s.section)).filter(Boolean),
      ]),
    ].sort();

    const semesters = [...new Set(assignments.map((a) => normalize(a.semester)).filter(Boolean))].sort();
    const subjects = [...new Set(assignments.map((a) => normalize(a.subject)).filter(Boolean))].sort((a, b) => a.localeCompare(b));

    const subjectsByContext = assignments.map((a) => ({
      department: upper(a.department),
      year: upper(a.year),
      section: upper(a.section),
      semester: normalize(a.semester),
      subject: normalize(a.subject),
      facultyId: normalize(a.facultyId),
      facultyName: normalize(a.facultyName),
    }));

    return res.status(200).json({
      success: true,
      meta: {
        departments,
        years: years.length ? years : YEAR_VALUES,
        sections,
        semesters,
        subjects,
        subjectsByContext,
        academicYears: getAcademicYearOptions(),
        periods: [1, 2, 3, 4, 5, 6, 7, 8],
      },
      notes: {
        sectionOptional: true,
        rosterSource: "Students matched by department, year and section (legacy students without a section are unsectioned only).",
        subjectSource: "FacultySubject assignments (real configured data).",
      },
    });
  } catch (error) {
    console.error("General Attendance Meta Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load general attendance options." });
  }
};

const getRoster = async (req, res) => {
  try {
    const selectors = parseSelectors(req.query);
    const scopeError = enforceDepartmentScope(req, selectors);
    if (scopeError) {
      return res.status(scopeError.status).json({ success: false, message: scopeError.message });
    }

    const err = validateSelectors(selectors, { requireDatePeriod: false });
    if (err) return res.status(400).json({ success: false, message: err });

    const assignments = await sessionAssignments(selectors);
    const sectionError = validateSectionConfiguration(selectors, assignments);
    if (sectionError) {
      return res.status(400).json({ success: false, message: sectionError });
    }

    const students = await Student.find(buildRosterFilter(selectors))
      .select("studentId name department year section")
      .sort({ studentId: 1 })
      .lean();

    const assigned = await findAssignedFaculty(selectors, assignments);

    return res.status(200).json({
      success: true,
      students: students.map((s) => ({
        studentId: s.studentId,
        rollNo: s.studentId,
        name: s.name,
        department: s.department,
        year: s.year,
        section: s.section || "",
      })),
      assignedFaculty: assigned,
      context: {
        department: selectors.department,
        academicYear: selectors.academicYear,
        year: selectors.year,
        section: selectors.section,
        semester: selectors.semester,
        subject: selectors.subject,
      },
      notes: {
        rosterSource: "Students matched by department, year and section.",
      },
    });
  } catch (error) {
    console.error("General Attendance Roster Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load students for the selected class." });
  }
};

const checkDuplicate = async (req, res) => {
  try {
    const selectors = parseSelectors(req.query);
    const scopeError = enforceDepartmentScope(req, selectors);
    if (scopeError) {
      return res.status(scopeError.status).json({ success: false, message: scopeError.message });
    }

    const err = validateSelectors(selectors, { requireDatePeriod: true });
    if (err) return res.status(400).json({ success: false, message: err });

    const existing = await GeneralAttendance.findOne(duplicateKey(selectors))
      .select("_id submittedBy createdAt department year section semester subject date period")
      .lean();

    return res.status(200).json({
      success: true,
      exists: !!existing,
      submission: existing
        ? {
            _id: existing._id,
            submittedBy: existing.submittedBy,
            createdAt: existing.createdAt,
          }
        : null,
    });
  } catch (error) {
    console.error("General Attendance Duplicate Check Error:", error);
    return res.status(500).json({ success: false, message: "Unable to check duplicate submission." });
  }
};

const createGeneralAttendance = async (req, res) => {
  try {
    const selectors = parseSelectors(req.body);
    const scopeError = enforceDepartmentScope(req, selectors);
    if (scopeError) {
      return res.status(scopeError.status).json({ success: false, message: scopeError.message });
    }

    const err = validateSelectors(selectors, { requireDatePeriod: true });
    if (err) return res.status(400).json({ success: false, message: err });

    const existing = await GeneralAttendance.findOne(duplicateKey(selectors));
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Attendance has already been submitted for this class, subject, date, and period.",
      });
    }

    const assignments = await sessionAssignments(selectors);
    const sectionError = validateSectionConfiguration(selectors, assignments);
    if (sectionError) {
      return res.status(400).json({ success: false, message: sectionError });
    }

    const rawEntries = Array.isArray(req.body.entries) ? req.body.entries : [];
    if (rawEntries.length === 0) {
      return res.status(400).json({ success: false, message: "Student attendance entries are required." });
    }

    const roster = await Student.find(buildRosterFilter(selectors)).select("studentId name section").lean();
    if (roster.length === 0) {
      const sectionLabel = selectors.section ? ` Section ${selectors.section}` : " with no section";
      return res.status(400).json({
        success: false,
        message: `No students found for ${selectors.department} Year ${selectors.year}${sectionLabel}.`,
      });
    }

    const rosterMap = new Map(roster.map((s) => [upper(s.studentId), s]));
    const seen = new Set();
    const entries = [];

    for (const item of rawEntries) {
      const studentId = upper(item?.studentId || item?.rollNo);
      const status = normalize(item?.status);
      if (!studentId) return res.status(400).json({ success: false, message: "Each entry must include a studentId." });
      if (status !== "Present" && status !== "Absent") {
        return res.status(400).json({ success: false, message: `Invalid status for ${studentId}. Use Present or Absent.` });
      }
      if (!rosterMap.has(studentId)) {
        return res.status(400).json({
          success: false,
          message: `Student ${studentId} does not belong to the selected department, year and section.`,
        });
      }
      if (seen.has(studentId)) {
        return res.status(400).json({ success: false, message: `Duplicate entry for student ${studentId}.` });
      }
      seen.add(studentId);
      const rosterStudent = rosterMap.get(studentId);
      entries.push({
        studentId: rosterStudent.studentId,
        rollNo: rosterStudent.studentId,
        name: rosterStudent.name || "",
        status,
      });
    }

    if (entries.length !== roster.length) {
      const missing = roster
        .map((s) => upper(s.studentId))
        .filter((id) => !seen.has(id))
        .slice(0, 5);
      return res.status(400).json({
        success: false,
        message: `All students must be marked before submission. Missing: ${missing.join(", ")}${roster.length - seen.size > 5 ? "..." : ""}`,
      });
    }

    const presentCount = entries.filter((e) => e.status === "Present").length;
    const absentCount = entries.length - presentCount;

    const user = req.user;
    const submittedBy = {
      userId: user._id,
      facultyId: normalize(user.facultyId),
      name: normalize(user.name),
      email: normalize(user.email),
      role: getSubmitterRole(user),
    };

    const assigned = await findAssignedFaculty(selectors, assignments);

    const doc = await GeneralAttendance.create({
      ...duplicateKey(selectors),
      submittedBy,
      assignedFacultyId: assigned.assignedFacultyId,
      assignedFacultyName: assigned.assignedFacultyName,
      entries,
      totalStudents: entries.length,
      presentCount,
      absentCount,
    });

    return res.status(201).json({
      success: true,
      message: "General attendance submitted successfully.",
      submission: shapeSubmission(doc),
    });
  } catch (error) {
    console.error("Create General Attendance Error:", error);
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Attendance has already been submitted for this class, subject, date, and period.",
      });
    }
    return res.status(500).json({ success: false, message: "Unable to submit general attendance." });
  }
};

const getMyHistory = async (req, res) => {
  try {
    const list = await GeneralAttendance.find({ "submittedBy.userId": req.user._id })
      .select("-entries")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return res.status(200).json({ success: true, submissions: list });
  } catch (error) {
    console.error("General Attendance My History Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load your attendance history." });
  }
};

const getAuthorizedHistory = async (req, res) => {
  try {
    const roles = actorRoles(req.user);
    const filter = {};

    if (roles.isPrincipal || roles.isAdmin) {
      if (req.query.department) filter.department = upper(req.query.department);
    } else if (roles.isHod) {
      const dept = upper(req.user.department);
      if (!dept) {
        return res.status(400).json({ success: false, message: "Your HOD account has no department assigned." });
      }
      filter.department = dept;
    } else {
      return res.status(403).json({ success: false, message: "You are not authorized to view this attendance history." });
    }

    if (req.query.academicYear) filter.academicYear = normalize(req.query.academicYear);
    if (req.query.year) filter.year = upper(req.query.year);
    if (req.query.section !== undefined && String(req.query.section).trim() !== "") {
      filter.section = upper(req.query.section);
    }
    if (req.query.semester) filter.semester = normalize(req.query.semester);
    if (req.query.date) filter.date = normalize(req.query.date);
    if (req.query.subject) filter.subject = normalize(req.query.subject);

    const list = await GeneralAttendance.find(filter)
      .select("-entries")
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    return res.status(200).json({
      success: true,
      submissions: list,
      scope: roles.isPrincipal || roles.isAdmin ? "institution" : "department",
    });
  } catch (error) {
    console.error("General Attendance Authorized History Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load attendance history." });
  }
};

const getSubmissionById = async (req, res) => {
  try {
    const doc = await GeneralAttendance.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ success: false, message: "Attendance submission not found." });

    const roles = actorRoles(req.user);
    const isOwner = String(doc.submittedBy?.userId) === String(req.user._id);
    const sameDept = roles.isHod && upper(req.user.department) && upper(req.user.department) === upper(doc.department);

    if (!(isOwner || roles.isAdmin || roles.isPrincipal || sameDept)) {
      return res.status(403).json({ success: false, message: "You are not authorized to view this submission." });
    }

    return res.status(200).json({ success: true, submission: doc });
  } catch (error) {
    console.error("General Attendance Detail Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load attendance submission." });
  }
};

module.exports = {
  getMeta,
  getRoster,
  checkDuplicate,
  createGeneralAttendance,
  getMyHistory,
  getAuthorizedHistory,
  getSubmissionById,
};
