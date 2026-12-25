const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    department: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    year: {
      type: String,
      required: true,
      enum: ["I", "II", "III", "IV"],
    },

    section: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
      validate: {
        validator: (v) => v === "" || /^[A-Z0-9]{1,10}$/.test(String(v)),
        message: "Section must be empty or 1-10 alphanumeric characters.",
      },
    },

    program: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },

    semester: {
      type: String,
      default: "",
      trim: true,
    },

    academicYear: {
      type: String,
      default: "",
      trim: true,
    },

    classLabel: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },

    cgpa: {
      type: Number,
      required: true,
      min: 0,
      max: 10,
    },

    phone: {
      type: String,
      required: false,
      default: "",
      trim: true,
      match: /^$|^[0-9]{10}$/,
    },
  },
  {
    timestamps: true,
  }
);

studentSchema.index({ department: 1, year: 1, section: 1 });

module.exports = mongoose.model("Student", studentSchema);