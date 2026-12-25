// backend/routes/timetableRoutes.js
const express = require("express");
const router = express.Router();
const {
  verifyToken,
  canManageTimetable,
  canManageFacultyMapping,
} = require("../middleware/authMiddleware");
const controller = require("../controllers/timetableController");

router.use(verifyToken);

router.get("/config", controller.getConfig);
router.put("/config", canManageTimetable, controller.updateConfig);

router.get("/classes", controller.getClasses);
router.get("/entries", controller.getEntries);
router.post("/entries", canManageTimetable, controller.createEntry);
router.put("/entries/:id", canManageTimetable, controller.updateEntry);
router.delete("/entries/:id", canManageTimetable, controller.deleteEntry);
router.post("/import", canManageTimetable, controller.importEntries);

router.get("/faculty/me", controller.getFacultyMe);
router.get("/faculty-mapping", controller.getFacultyMappings);
router.post("/faculty-mapping", canManageFacultyMapping, controller.upsertFacultyMapping);

module.exports = router;
