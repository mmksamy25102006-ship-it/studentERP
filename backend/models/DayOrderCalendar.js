// backend/models/DayOrderCalendar.js
const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    date: { type: String, required: true, trim: true },
    scopeType: { type: String, required: true, enum: ["COLLEGE", "DEPARTMENT"] },
    department: {
      type: String,
      default: null,
      trim: true,
      uppercase: true,
    },
    dayOrder: {
      type: Number,
      default: null,
      min: 1,
      max: 6,
    },
    state: {
      type: String,
      required: true,
      enum: ["DAY_ORDER", "HOLIDAY", "UNASSIGNED"],
      default: "DAY_ORDER",
    },
    note: { type: String, default: "", trim: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

schema.index({ date: 1, scopeType: 1, department: 1 }, { unique: true });
schema.index({ date: 1, isActive: 1 });

module.exports = mongoose.model("DayOrderCalendar", schema);
