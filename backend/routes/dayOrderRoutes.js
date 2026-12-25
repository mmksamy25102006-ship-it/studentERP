// backend/routes/dayOrderRoutes.js
const express = require("express");
const router = express.Router();
const { verifyToken, canManageDayOrder } = require("../middleware/authMiddleware");
const controller = require("../controllers/dayOrderController");

router.use(verifyToken);

router.get("/", controller.getCalendar);
router.get("/resolve", controller.resolveDate);
router.post("/", canManageDayOrder, controller.upsertAssignment);
router.delete("/:id", canManageDayOrder, controller.deleteAssignment);

module.exports = router;
