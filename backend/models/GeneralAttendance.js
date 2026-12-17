const mongoose = require("mongoose");

const generalAttendanceEntrySchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, trim: true },
    rollNo: { type: String, trim: true, default: "" },
    name: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["Present", "Absent"],
      required: true,
    },
  },
  { _id: false }
);

const generalAttendanceSchema = new mongoose.Schema(
  {
    department: { type: String, required: true, trim: true, uppercase: true },
    academicYear: { type: String, required: true, trim: true },
    year: {
      type: String,
      required: true,
      trim: true,
      enum: ["I", "II", "III", "IV"],
    },
    section: { type: String, trim: true, default: "" },
    semester: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    date: { type: String, required: true, trim: true }, // YYYY-MM-DD
    period: { type: Number, required: true, min: 1 },

    submittedBy: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
      facultyId: { type: String, trim: true, default: "" },
      name: { type: String, trim: true, default: "" },
      email: { type: String, trim: true, default: "" },
      role: {
        type: String,
        enum: ["faculty", "hod", "admin", "principal"],
        default: "faculty",
      },
    },

    // Regular/assigned faculty for this class-subject when known (optional).
    assignedFacultyId: { type: String, trim: true, default: "" },
    assignedFacultyName: { type: String, trim: true, default: "" },

    entries: {
      type: [generalAttendanceEntrySchema],
      required: true,
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: "At least one student entry is required.",
      },
    },

    totalStudents: { type: Number, required: true, min: 0 },
    presentCount: { type: Number, required: true, min: 0 },
    absentCount: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

// Prevent duplicate submissions for the same class/session.
// Section is always stored as "" when not used so unsectioned classes collide correctly.
generalAttendanceSchema.index(
  {
    department: 1,
    academicYear: 1,
    year: 1,
    section: 1,
    semester: 1,
    subject: 1,
    date: 1,
    period: 1,
  },
  { unique: true, name: "general_attendance_unique_submission" }
);

generalAttendanceSchema.index({ "submittedBy.userId": 1, createdAt: -1 });
generalAttendanceSchema.index({ department: 1, createdAt: -1 });

module.exports = mongoose.model("GeneralAttendance", generalAttendanceSchema);
