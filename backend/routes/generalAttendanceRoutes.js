const express = require("express");
const router = express.Router();

const {
  getMeta,
  getRoster,
  checkDuplicate,
  createGeneralAttendance,
  getMyHistory,
  getAuthorizedHistory,
  getSubmissionById,
} = require("../controllers/generalAttendanceController");

const {
  verifyToken,
  isFaculty,
  isHodOrPrincipal,
} = require("../middleware/authMiddleware");

// Shared metadata for faculty entry pages (read-only options from real DB data).
router.get("/meta", verifyToken, isFaculty, getMeta);

// Roster, duplicate check and all submissions require faculty identity.
router.get("/roster", verifyToken, isFaculty, getRoster);
router.get("/duplicate-check", verifyToken, isFaculty, checkDuplicate);
router.post("/", verifyToken, isFaculty, createGeneralAttendance);

// Faculty can only read their own submissions.
router.get("/my-history", verifyToken, isFaculty, getMyHistory);

// HOD / Principal / Admin authorized history.
// Detail endpoint additionally enforces owner / department / institution scope in controller.
router.get("/history", verifyToken, isHodOrPrincipal, getAuthorizedHistory);
router.get("/:id", verifyToken, getSubmissionById);

module.exports = router;
