// backend/controllers/dayOrderController.js
const DayOrderCalendar = require("../models/DayOrderCalendar");
const helpers = require("../utils/timetableHelpers");

const normalize = (v) => helpers.normalizeDepartment(v);

const getCalendar = async (req, res) => {
  try {
    const { from, to, department, date } = req.query;
    const user = req.user;
    const scope = helpers.getDepartmentScope(user);

    if (scope === "__none__") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }
    if (scope && department && normalize(department) !== scope) {
      return res.status(403).json({ success: false, message: "HOD can only view their own department calendar." });
    }

    const query = { isActive: true };
    if (date) query.date = date;
    if (from || to) {
      query.date = {};
      if (from) query.date.$gte = from;
      if (to) query.date.$lte = to;
    }
    if (scope) {
      query.$or = [{ scopeType: "COLLEGE" }, { scopeType: "DEPARTMENT", department: scope }];
    } else if (department) {
      query.$or = [{ scopeType: "COLLEGE" }, { scopeType: "DEPARTMENT", department: normalize(department) }];
    }

    const entries = await DayOrderCalendar.find(query).sort({ date: 1, scopeType: 1 }).lean();
    return res.status(200).json({ success: true, entries });
  } catch (error) {
    console.error("GET DAY ORDER CALENDAR ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch day order calendar", error: error.message });
  }
};

const resolveDate = async (req, res) => {
  try {
    const { date, department } = req.query;
    if (!date) return res.status(400).json({ success: false, message: "date is required" });
    const user = req.user;
    const scope = helpers.getDepartmentScope(user);
    if (scope && department && normalize(department) !== scope) {
      return res.status(403).json({ success: false, message: "HOD can only resolve their own department day order." });
    }
    const resolved = await helpers.resolveDayOrderForDate(date, department ? normalize(department) : scope);
    return res.status(200).json({ success: true, date, resolved });
  } catch (error) {
    console.error("RESOLVE DAY ORDER ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to resolve day order", error: error.message });
  }
};

const upsertAssignment = async (req, res) => {
  try {
    const { date, scopeType, department, dayOrder, state = "DAY_ORDER", note = "" } = req.body;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: "date must be YYYY-MM-DD" });
    }
    if (!["COLLEGE", "DEPARTMENT"].includes(scopeType)) {
      return res.status(400).json({ success: false, message: "scopeType must be COLLEGE or DEPARTMENT" });
    }
    if (!["DAY_ORDER", "HOLIDAY", "UNASSIGNED"].includes(state)) {
      return res.status(400).json({ success: false, message: "Invalid state" });
    }
    if (state === "DAY_ORDER" && (!dayOrder || Number(dayOrder) < 1 || Number(dayOrder) > 6)) {
      return res.status(400).json({ success: false, message: "dayOrder must be between 1 and 6" });
    }

    const user = req.user;
    const scope = helpers.getDepartmentScope(user);
    const requestedDept = normalize(department || scope || "");
    if (scope === "__none__") {
      return res.status(403).json({ success: false, message: "Access denied" });
    }
    if (helpers.isHod(user)) {
      if (scopeType !== "DEPARTMENT") {
        return res.status(403).json({ success: false, message: "HOD can only manage department-scoped day orders." });
      }
      if (!scope || requestedDept !== scope) {
        return res.status(403).json({ success: false, message: "HOD can only manage their own department day orders." });
      }
    }
    if (scopeType === "DEPARTMENT") {
      if (!department) return res.status(400).json({ success: false, message: "department is required for DEPARTMENT scope" });
    }

    const dept = scopeType === "DEPARTMENT" ? requestedDept : null;

    if (scopeType === "DEPARTMENT") {
      const conflict = await DayOrderCalendar.findOne({ date, scopeType: "COLLEGE", isActive: true }).lean();
      if (conflict) {
        return res.status(409).json({
          success: false,
          message: `A college-wide ${conflict.state === "HOLIDAY" ? "HOLIDAY" : "Day Order " + conflict.dayOrder} is already assigned for ${date}. Contact Admin or Principal to change it.`,
        });
      }
    } else {
      const conflict = await DayOrderCalendar.findOne({ date, scopeType: "DEPARTMENT", isActive: true }).lean();
      if (conflict) {
        return res.status(409).json({
          success: false,
          message: `Department-specific day order exists for ${conflict.department} on ${date}. Remove it before assigning a college-wide day order.`,
        });
      }
    }

    const entry = await DayOrderCalendar.findOneAndUpdate(
      { date, scopeType, department: dept },
      {
        date,
        scopeType,
        department: dept,
        dayOrder: state === "DAY_ORDER" ? Number(dayOrder) : null,
        state,
        note,
        updatedBy: user._id,
        isActive: true,
      },
      { upsert: true, returnDocument: "after", runValidators: true }
    );

    return res.status(200).json({ success: true, message: "Day order assignment saved", entry });
  } catch (error) {
    console.error("UPSERT DAY ORDER ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to save day order assignment", error: error.message });
  }
};

const deleteAssignment = async (req, res) => {
  try {
    const entry = await DayOrderCalendar.findById(req.params.id);
    if (!entry) return res.status(404).json({ success: false, message: "Assignment not found" });
    const user = req.user;
    const scope = helpers.getDepartmentScope(user);
    if (scope === "__none__") return res.status(403).json({ success: false, message: "Access denied" });
    if (helpers.isHod(user)) {
      if (entry.scopeType !== "DEPARTMENT" || normalize(entry.department || "") !== scope) {
        return res.status(403).json({ success: false, message: "HOD can only delete their own department assignments." });
      }
    }
    await DayOrderCalendar.findByIdAndDelete(req.params.id);
    return res.status(200).json({ success: true, message: "Day order assignment deleted" });
  } catch (error) {
    console.error("DELETE DAY ORDER ERROR:", error);
    return res.status(500).json({ success: false, message: "Failed to delete day order assignment", error: error.message });
  }
};

module.exports = {
  getCalendar,
  resolveDate,
  upsertAssignment,
  deleteAssignment,
};

