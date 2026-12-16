const express = require("express");

const {
  getAllAttendance,
  getStudentAttendance,
  createAttendance,
  getAttendanceCalendar,
  getAttendanceDayDetails,
} = require("../controllers/attendanceController");

const router = express.Router();

const {
  verifyToken,
  isFacultyOrAdmin,
  ownsStudent,
} = require("../middleware/authMiddleware");

// GET monthly attendance calendar summary (faculty-scoped)
router.get(
  "/calendar",
  verifyToken,
  isFacultyOrAdmin,
  getAttendanceCalendar
);

// GET attendance details for a specific day (faculty-scoped)
router.get(
  "/day",
  verifyToken,
  isFacultyOrAdmin,
  getAttendanceDayDetails
);

// GET all attendance
router.get(
  "/",
  verifyToken,
  isFacultyOrAdmin,
  getAllAttendance
);

// GET attendance for a specific student
router.get(
  "/student/:studentId",
  verifyToken,
  ownsStudent("studentId"),
  getStudentAttendance
);

// CREATE / UPDATE attendance
router.post(
  "/",
  verifyToken,
  isFacultyOrAdmin,
  createAttendance
);

module.exports = router;