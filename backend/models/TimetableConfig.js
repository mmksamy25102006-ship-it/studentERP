// backend/models/TimetableConfig.js
const mongoose = require("mongoose");

const periodSchema = new mongoose.Schema(
  {
    period: { type: Number, required: true, min: 1, max: 5 },
    label: { type: String, default: "" },
    start: { type: String, required: true },
    end: { type: String, required: true },
  },
  { _id: false }
);

const schema = new mongoose.Schema(
  {
    academicYear: { type: String, required: true, trim: true },
    semesterType: { type: String, required: true, enum: ["ODD", "EVEN"], default: "ODD" },
    workingHours: {
      start: { type: String, default: "08:30" },
      end: { type: String, default: "13:00" },
    },
    periodMinutes: { type: Number, default: 51 },
    breakMinutes: { type: Number, default: 15 },
    breakAfterPeriod: { type: Number, default: 2 },
    periods: { type: [periodSchema], default: [] },
    break: {
      label: { type: String, default: "Break" },
      start: { type: String, default: "10:12" },
      end: { type: String, default: "10:27" },
      afterPeriod: { type: Number, default: 2 },
    },
    updatedBy: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

schema.index({ academicYear: 1, semesterType: 1 }, { unique: true });

module.exports = mongoose.model("TimetableConfig", schema);
