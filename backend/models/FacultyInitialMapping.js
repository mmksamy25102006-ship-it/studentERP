// backend/models/FacultyInitialMapping.js
const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    initials: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    facultyName: { type: String, default: "", trim: true },
    department: { type: String, default: "", trim: true, uppercase: true },
    status: {
      type: String,
      required: true,
      enum: ["UNMAPPED", "MAPPED", "INACTIVE"],
      default: "UNMAPPED",
    },
    note: { type: String, default: "", trim: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

schema.index({ initials: 1 }, { unique: true });

module.exports = mongoose.model("FacultyInitialMapping", schema);
