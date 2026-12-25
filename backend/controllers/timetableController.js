// backend/controllers/timetableController.js
const TimetableEntry = require("../models/TimetableEntry");
const TimetableConfig = require("../models/TimetableConfig");
const FacultyInitialMapping = require("../models/FacultyInitialMapping");
const User = require("../models/User");
const helpers = require("../utils/timetableHelpers");

const normalize = (v) => (v == null ? "" : String(v).trim().toUpperCase());
const normalizeDept = (v) => helpers.normalizeDepartment(v);

const getConfig = async (req, res) => {
  try {
    const { academicYear = "2026-2027", semesterType = "ODD" } = req.query;
    const config = await helpers.getActiveConfig(academicYear, semesterType);
    return res.status(200).json({ success: true, config });
  } catch (error) {
    console.error("GET TIMETABLE CONFIG ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch timetable config", error: error.message });
  }
};

const updateConfig = async (req, res) => {
  try {
    const { academicYear = "2026-2027", semesterType = "ODD", periods, break: breakInfo, workingHours, periodMinutes, breakMinutes, breakAfterPeriod } = req.body;

    if (!Array.isArray(periods) || periods.length !== 5) {
      return res.status(400).json({ success: false, message: "periods must contain exactly 5 entries" });
    }
    const validPeriods = periods.every((p) => Number(p.period) >= 1 && Number(p.period) <= 5 && p.start && p.end);
    if (!validPeriods) {
      return res.status(400).json({ success: false, message: "Invalid period definitions" });
    }

    const payload = {
      academicYear,
      semesterType,
      workingHours: workingHours || helpers.DEFAULT_CONFIG.workingHours,
      periodMinutes: Number(periodMinutes) || 51,
      breakMinutes: Number(breakMinutes) || 15,
      breakAfterPeriod: Number(breakAfterPeriod) || 2,
      periods: periods.map((p) => ({
        period: Number(p.period),
        label: p.label || `P${p.period}`,
        start: p.start,
        end: p.end,
      })).sort((a, b) => a.period - b.period),
      break: {
        label: breakInfo?.label || "Break",
        start: breakInfo?.start || helpers.DEFAULT_BREAK.start,
        end: breakInfo?.end || helpers.DEFAULT_BREAK.end,
        afterPeriod: Number(breakInfo?.afterPeriod) || 2,
      },
      updatedBy: req.user._id,
      isActive: true,
    };

    const config = await TimetableConfig.findOneAndUpdate(
      { academicYear, semesterType },
      payload,
      { returnDocument: "after", upsert: true, runValidators: true }
    );

    return res.status(200).json({ success: true, message: "Timetable config updated", config });
  } catch (error) {
    console.error("UPDATE TIMETABLE CONFIG ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to update timetable config", error: error.message });
  }
};

const getClasses = async (req, res) => {
  try {
    const classes = await TimetableEntry.distinct("classLabel", { isActive: true });
    const sorted = classes.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return res.status(200).json({ success: true, classes: sorted });
  } catch (error) {
    console.error("GET CLASSES ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch classes", error: error.message });
  }
};

const getEntries = async (req, res) => {
  try {
    const user = req.user;
    const {
      academicYear = "2026-2027",
      semesterType = "ODD",
      dayOrder,
      period,
      classLabel,
      department,
      program,
      classYear,
      section,
      facultyInitials,
      date,
    } = req.query;

    const query = { academicYear, semesterType, isActive: true };
    if (dayOrder) query.dayOrder = Number(dayOrder);
    if (period) query.period = Number(period);
    if (classLabel) query.classLabel = normalize(classLabel);
    if (department) query.department = normalizeDept(department);
    if (program) query.program = normalize(program);
    if (classYear) query.classYear = normalize(classYear);
    if (section) query.section = normalize(section);
    if (facultyInitials) query.facultyInitials = normalize(facultyInitials);

    const scope = helpers.getDepartmentScope(user);
    if (scope === "__none__") {
      if (helpers.isStudent(user)) {
        const student = await helpers.resolveStudentClass(user);
        if (!student || !student.classLabel) {
          return res.status(200).json({
            success: true,
            entries: [],
            dayOrder: null,
            resolution: { state: "UNASSIGNED" },
            warning: "Student class mapping is missing. Contact Admin.",
          });
        }
        query.classLabel = normalize(student.classLabel);
        let resolved = null;
        if (date) {
          resolved = await helpers.resolveDayOrderForDate(date, normalizeDept(student.department));
          if (resolved.state === "HOLIDAY") {
            return res.status(200).json({ success: true, entries: [], dayOrder: null, resolution: resolved, classLabel: student.classLabel });
          }
          if (!resolved.dayOrder) {
            return res.status(200).json({ success: true, entries: [], dayOrder: null, resolution: resolved, classLabel: student.classLabel });
          }
          query.dayOrder = resolved.dayOrder;
        }
        const entries = await TimetableEntry.find(query).sort({ dayOrder: 1, period: 1 }).lean();
        return res.status(200).json({ success: true, entries, dayOrder: resolved?.dayOrder || null, resolution: resolved, classLabel: student.classLabel });
      }

      if (helpers.isFaculty(user)) {
        const fac = await helpers.getFacultyInitialsSet(user);
        if (!fac.mapped) {
          return res.status(200).json({
            success: true,
            entries: [],
            dayOrder: null,
            resolution: { state: "UNASSIGNED" },
            warning: "Your faculty initials are not mapped yet. Contact Admin.",
            mapping: fac,
          });
        }
        query.facultyInitials = fac.initials[0];
        const dateStr = date || new Date().toISOString().slice(0, 10);
        const resolved = await helpers.resolveDayOrderForDate(dateStr, normalizeDept(user.department));
        const entries = resolved.dayOrder
          ? await TimetableEntry.find({ ...query, dayOrder: resolved.dayOrder }).sort({ dayOrder: 1, period: 1 }).lean()
          : [];
        return res.status(200).json({ success: true, entries, dayOrder: resolved.dayOrder, resolution: resolved, mapping: fac });
      }

      return res.status(403).json({ success: false, message: "Access denied" });
    }

    if (scope && department && normalizeDept(department) !== scope) {
      return res.status(403).json({ success: false, message: "HOD can only access timetables for their own department." });
    }
    if (scope && !department) query.department = scope;

    let resolved = null;
    let effectiveDayOrder = dayOrder ? Number(dayOrder) : null;
    if (!effectiveDayOrder && date) {
      resolved = await helpers.resolveDayOrderForDate(date, department ? normalizeDept(department) : scope);
      effectiveDayOrder = resolved.dayOrder;
      if (resolved.state === "HOLIDAY") {
        return res.status(200).json({ success: true, entries: [], dayOrder: null, resolution: resolved });
      }
    }
    if (effectiveDayOrder) query.dayOrder = effectiveDayOrder;

    const entries = await TimetableEntry.find(query).sort({ dayOrder: 1, classLabel: 1, period: 1 }).lean();
    return res.status(200).json({ success: true, entries, dayOrder: effectiveDayOrder, resolution: resolved });
  } catch (error) {
    console.error("GET TIMETABLE ENTRIES ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch timetable entries", error: error.message });
  }
};

const getFacultyMe = async (req, res) => {
  try {
    const fac = await helpers.getFacultyInitialsSet(req.user);
    const allInitials = await FacultyInitialMapping.find({ status: { $ne: "INACTIVE" } }).select("initials facultyName status").lean();
    const unmapped = allInitials.filter((m) => m.status === "UNMAPPED");
    if (!fac.mapped) {
      return res.status(200).json({
        success: true,
        mapped: false,
        entries: [],
        warning: "Your faculty initials are not mapped yet. Contact Admin.",
        availableInitials: allInitials,
        unmappedInitials: unmapped,
      });
    }
    const entries = await TimetableEntry.find({
      facultyInitials: fac.initials[0],
      isActive: true,
    }).sort({ dayOrder: 1, period: 1 }).lean();
    return res.status(200).json({
      success: true,
      mapped: true,
      mapping: fac.mapping,
      entries,
      warning: unmapped.length ? `${unmapped.length} faculty initials remain unmapped; some sessions may be hidden.` : "",
      availableInitials: allInitials,
      unmappedInitials: unmapped,
    });
  } catch (error) {
    console.error("GET FACULTY ME ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch faculty assignments", error: error.message });
  }
};

const createEntry = async (req, res) => {
  try {
    const payload = { ...req.body };
    payload.classLabel = normalize(payload.classLabel);
    payload.subjectRaw = payload.subjectRaw || payload.subjectName || "";
    payload.subjectName = payload.subjectName || payload.subjectRaw || "";
    payload.facultyInitials = (payload.facultyInitials || []).map(normalize).filter(Boolean);
    payload.academicYear = payload.academicYear || "2026-2027";
    payload.semesterType = payload.semesterType || "ODD";

    const needsClassMeta =
      !payload.department || !payload.program || !payload.classYear;

    if (needsClassMeta && payload.classLabel) {
      const reference = await TimetableEntry.findOne({
        classLabel: payload.classLabel,
        isActive: true,
      }).lean();

      if (reference) {
        payload.department = payload.department || reference.department;
        payload.program = payload.program || reference.program;
        payload.classYear = payload.classYear || reference.classYear;
        payload.section = payload.section || reference.section || "";
      } else {
        const tokens = payload.classLabel.split(/\s+/).filter(Boolean);
        payload.classYear = payload.classYear || tokens[0] || "";
        payload.program = payload.program || tokens[1] || "";
        payload.section = payload.section || tokens.slice(2).join(" ");
        payload.department = payload.department || "CS";
      }
    }

    payload.department = normalizeDept(payload.department);
    payload.program = normalize(payload.program);
    payload.classYear = normalize(payload.classYear);
    payload.section = normalize(payload.section);

    const key = {
      academicYear: payload.academicYear,
      semesterType: payload.semesterType,
      classLabel: payload.classLabel,
      dayOrder: Number(payload.dayOrder),
      period: Number(payload.period),
    };
    const { _id, createdAt, updatedAt, ...data } = payload;
    const existing = await TimetableEntry.findOne(key).lean();
    const entry = await TimetableEntry.findOneAndUpdate(
      key,
      { $set: data, $setOnInsert: { isActive: true } },
      { upsert: true, new: true, runValidators: true }
    );
    return res.status(existing ? 200 : 201).json({
      success: true,
      message: existing ? "Timetable entry updated" : "Timetable entry created",
      entry,
    });
  } catch (error) {
    console.error("CREATE TIMETABLE ENTRY ERROR:", error);
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An entry already exists for this class, day order and period. Edit the existing cell instead.",
      });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Invalid timetable entry: " + error.message,
      });
    }
    return res.status(500).json({ success: false, message: "Failed to create timetable entry", error: error.message });
  }
};

const updateEntry = async (req, res) => {
  try {
    const entry = await TimetableEntry.findById(req.params.id);
    if (!entry) return res.status(404).json({ success: false, message: "Entry not found" });
    const { _id, createdAt, updatedAt, ...updates } = req.body;
    Object.assign(entry, updates);
    await entry.save();
    return res.status(200).json({ success: true, message: "Timetable entry updated", entry });
  } catch (error) {
    console.error("UPDATE TIMETABLE ENTRY ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to update timetable entry", error: error.message });
  }
};

const deleteEntry = async (req, res) => {
  try {
    const entry = await TimetableEntry.findByIdAndDelete(req.params.id);
    if (!entry) return res.status(404).json({ success: false, message: "Entry not found" });
    return res.status(200).json({ success: true, message: "Timetable entry deleted" });
  } catch (error) {
    console.error("DELETE TIMETABLE ENTRY ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to delete timetable entry", error: error.message });
  }
};

const importEntries = async (req, res) => {
  try {
    const { entries } = req.body;
    if (!Array.isArray(entries) || !entries.length) {
      return res.status(400).json({ success: false, message: "entries array is required" });
    }
    let created = 0;
    let updated = 0;
    for (const item of entries) {
      const key = {
        academicYear: item.academicYear || "2026-2027",
        semesterType: item.semesterType || "ODD",
        classLabel: normalize(item.classLabel),
        dayOrder: Number(item.dayOrder),
        period: Number(item.period),
      };
      const data = {
        ...item,
        ...key,
        department: normalizeDept(item.department),
        program: normalize(item.program),
        classYear: normalize(item.classYear),
        section: normalize(item.section),
        subjectRaw: item.subjectRaw || item.subjectName || "",
        facultyInitials: (item.facultyInitials || []).map(normalize).filter(Boolean),
        isActive: true,
      };
      const result = await TimetableEntry.findOneAndUpdate(key, data, { upsert: true, returnDocument: "after", runValidators: true });
      if (result.createdAt && result.updatedAt && result.createdAt.getTime() === result.updatedAt.getTime()) created++;
      else updated++;
    }
    return res.status(200).json({ success: true, message: "Import complete", created, updated, total: entries.length });
  } catch (error) {
    console.error("IMPORT TIMETABLE ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to import timetable", error: error.message });
  }
};

const getFacultyMappings = async (req, res) => {
  try {
    const mappings = await FacultyInitialMapping.find().sort({ initials: 1 }).lean();
    const faculty = await User.find({ role: "faculty" }).select("name facultyId department isHod isPrincipal").lean();
    return res.status(200).json({ success: true, mappings, faculty });
  } catch (error) {
    console.error("GET FACULTY MAPPINGS ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch faculty mappings", error: error.message });
  }
};

const upsertFacultyMapping = async (req, res) => {
  try {
    const { initials, facultyId, status = "MAPPED", facultyName = "", department = "", note = "" } = req.body;
    const key = normalize(initials);
    if (!key) return res.status(400).json({ success: false, message: "initials are required" });
    const user = facultyId ? await User.findById(facultyId).lean() : null;
    const mapping = await FacultyInitialMapping.findOneAndUpdate(
      { initials: key },
      {
        initials: key,
        facultyId: user ? user._id : null,
        facultyName: user ? user.name : facultyName,
        department: user ? normalizeDept(user.department) : normalizeDept(department),
        status,
        note,
        updatedBy: req.user._id,
      },
      { upsert: true, returnDocument: "after", runValidators: true }
    );
    return res.status(200).json({ success: true, message: "Faculty mapping saved", mapping });
  } catch (error) {
    console.error("UPSERT FACULTY MAPPING ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to save faculty mapping", error: error.message });
  }
};

module.exports = {
  getConfig,
  updateConfig,
  getClasses,
  getEntries,
  getFacultyMe,
  createEntry,
  updateEntry,
  deleteEntry,
  importEntries,
  getFacultyMappings,
  upsertFacultyMapping,
};

