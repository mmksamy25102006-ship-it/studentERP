// backend/utils/timetableHelpers.js
const Student = require("../models/Student");
const TimetableConfig = require("../models/TimetableConfig");
const FacultyInitialMapping = require("../models/FacultyInitialMapping");
const DayOrderCalendar = require("../models/DayOrderCalendar");

const DEFAULT_PERIODS = [
  { period: 1, label: "P1", start: "08:30", end: "09:21" },
  { period: 2, label: "P2", start: "09:21", end: "10:12" },
  { period: 3, label: "P3", start: "10:27", end: "11:18" },
  { period: 4, label: "P4", start: "11:18", end: "12:09" },
  { period: 5, label: "P5", start: "12:09", end: "13:00" },
];

const DEFAULT_BREAK = {
  label: "Break",
  start: "10:12",
  end: "10:27",
  afterPeriod: 2,
};

const DEFAULT_CONFIG = {
  academicYear: "2026-2027",
  semesterType: "ODD",
  workingHours: { start: "08:30", end: "13:00" },
  periodMinutes: 51,
  breakMinutes: 15,
  breakAfterPeriod: 2,
  periods: DEFAULT_PERIODS,
  break: DEFAULT_BREAK,
};

const DEPARTMENT_ALIASES = {
  "COMPUTER SCIENCE": "CS",
  "COMPUTER SCIENCE AND ENGINEERING": "CS",
  "COMPUTER SCIENCE & ENGINEERING": "CS",
  CSE: "CS",
};

const normalizeDepartment = (value) => {
  const key = value == null ? "" : String(value).trim().toUpperCase();
  return DEPARTMENT_ALIASES[key] || key;
};

const isAdmin = (user) => user && user.role === "admin";
const isFaculty = (user) => user && user.role === "faculty";
const isStudent = (user) => user && user.role === "student";
const isHod = (user) => isFaculty(user) && user.isHod === true;
const isPrincipal = (user) => isFaculty(user) && user.isPrincipal === true;

const getDepartmentScope = (user) => {
  if (isAdmin(user) || isPrincipal(user)) return null;
  if (isHod(user)) return normalizeDepartment(user.department);
  return "__none__";
};

const getActiveConfig = async (academicYear = "2026-2027", semesterType = "ODD") => {
  const config = await TimetableConfig.findOne({
    academicYear,
    semesterType,
    isActive: true,
  }).lean();
  if (config) return config;
  return { ...DEFAULT_CONFIG, academicYear, semesterType, isDefault: true };
};

const resolveStudentClass = async (user) => {
  if (!isStudent(user) || !user.studentId) return null;
  const student = await Student.findOne({ studentId: user.studentId }).lean();
  if (!student) return null;
  if (student.classLabel) return student;
  const program = student.program || "BSC";
  const section = student.section || "";
  const classLabel = [student.year, program, section].filter(Boolean).join(" ");
  return { ...student, program, section, classLabel };
};

const getFacultyInitialsSet = async (user) => {
  if (!isFaculty(user) || !user.facultyId) return { initials: [], mapped: false, mapping: null };
  const mapping = await FacultyInitialMapping.findOne({
    facultyId: user._id,
    status: "MAPPED",
  }).lean();
  if (!mapping) {
    return {
      initials: [],
      mapped: false,
      mapping: null,
      facultyId: user.facultyId,
    };
  }
  return {
    initials: [mapping.initials],
    mapped: true,
    mapping,
    facultyId: user.facultyId,
  };
};

const resolveDayOrderForDate = async (date, department) => {
  const dept = department ? String(department).trim().toUpperCase() : null;
  const active = await DayOrderCalendar.find({ date, isActive: true }).lean();

  let record = null;
  if (dept) {
    record = active.find(
      (a) => a.scopeType === "DEPARTMENT" && a.department === dept
    );
  }
  if (!record) {
    record = active.find((a) => a.scopeType === "COLLEGE") || null;
  }
  if (!record) return { state: "UNASSIGNED", dayOrder: null, source: null };
  return {
    state: record.state,
    dayOrder: record.state === "DAY_ORDER" ? record.dayOrder : null,
    source: record.scopeType,
    note: record.note || "",
  };
};

module.exports = {
  DEFAULT_PERIODS,
  DEFAULT_BREAK,
  DEFAULT_CONFIG,
  normalizeDepartment,
  isAdmin,
  isFaculty,
  isStudent,
  isHod,
  isPrincipal,
  getDepartmentScope,
  getActiveConfig,
  resolveStudentClass,
  getFacultyInitialsSet,
  resolveDayOrderForDate,
};
