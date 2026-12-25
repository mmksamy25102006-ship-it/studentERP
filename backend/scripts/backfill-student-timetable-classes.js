const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

require("dotenv").config();
const mongoose = require("mongoose");
const Student = require("../models/Student");
const User = require("../models/User");

const CLASS_BY_STUDENT_ID = {
  CSE002: { program: "BSC", section: "A" },
  STU001: { program: "BSC", section: "A" },
  STU002: { program: "BSC", section: "A" },
  STU003: { program: "BSC", section: "A" },
  STU004: { program: "BSC", section: "B" },
  STU005: { program: "BSC", section: "B" },
  STU006: { program: "BSC", section: "B" },
};

const SEMESTER_BY_YEAR = {
  I: "1",
  II: "3",
  III: "5",
  IV: "7",
};

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);

  const students = await Student.find().lean();
  let updated = 0;

  for (const student of students) {
    const mapping = CLASS_BY_STUDENT_ID[student.studentId] || {
      program: "BSC",
      section: "",
    };
    const program = student.program || mapping.program;
    const section = student.section || mapping.section;
    const classLabel = student.classLabel || [student.year, program, section].filter(Boolean).join(" ");

    if (
      student.program !== program ||
      student.section !== section ||
      student.classLabel !== classLabel ||
      !student.academicYear ||
      !student.semester
    ) {
      await Student.updateOne(
        { _id: student._id },
        {
          $set: {
            program,
            section,
            classLabel,
            academicYear: student.academicYear || "2026-2027",
            semester: student.semester || SEMESTER_BY_YEAR[student.year] || "",
          },
        }
      );
      updated++;
      console.log(`${student.studentId} -> ${classLabel}`);
    }
  }

  const demoUser = await User.findOne({ email: "student@gmail.com", role: "student" });
  if (demoUser && !demoUser.studentId) {
    await User.updateOne({ _id: demoUser._id }, { $set: { studentId: "CSE002" } });
    console.log("student@gmail.com -> CSE002");
  }

  console.log(`Done. Students updated: ${updated}`);
  await mongoose.disconnect();
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
