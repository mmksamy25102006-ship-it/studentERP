// backend/models/TimetableEntry.js
const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    academicYear: { type: String, required: true, trim: true },
    semesterType: { type: String, required: true, enum: ["ODD", "EVEN"], default: "ODD" },
    department: { type: String, required: true, trim: true, uppercase: true },
    program: { type: String, required: true, trim: true, uppercase: true },
    classYear: { type: String, required: true, trim: true, uppercase: true },
    section: { type: String, default: "", trim: true, uppercase: true },
    classLabel: { type: String, required: true, trim: true, uppercase: true },
    dayOrder: { type: Number, required: true, min: 1, max: 6 },
    period: { type: Number, required: true, min: 1, max: 5 },
    subjectCode: { type: String, default: "", trim: true },
    subjectName: { type: String, default: "", trim: true },
    subjectRaw: { type: String, required: true, trim: true },
    facultyInitials: { type: [String], default: [] },
    facultyUserIds: { type: [mongoose.Schema.Types.ObjectId], ref: "User", default: [] },
    sessionType: {
      type: String,
      required: true,
      enum: ["THEORY", "LAB", "PROJECT", "FREE"],
      default: "THEORY",
    },
    labNo: { type: String, default: "", trim: true },
    spanId: { type: String, default: "", trim: true },
    spanStartPeriod: { type: Number, default: null, min: 1, max: 5 },
    spanLength: { type: Number, default: 1, min: 1, max: 5 },
    isSpanContinuation: { type: Boolean, default: false },
    sourcePdf: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

schema.index(
  { academicYear: 1, semesterType: 1, classLabel: 1, dayOrder: 1, period: 1 },
  { unique: true }
);
schema.index({ classLabel: 1, dayOrder: 1, period: 1, isActive: 1 });
schema.index({ facultyUserIds: 1, dayOrder: 1, period: 1 });
schema.index({ facultyInitials: 1, dayOrder: 1, period: 1 });
schema.index({ department: 1, program: 1, classYear: 1, section: 1 });
schema.index({ spanId: 1 });

module.exports = mongoose.model("TimetableEntry", schema);
