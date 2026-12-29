const express = require("express");
const router = express.Router();
const Student = require("../models/Student");

const {
  verifyToken,
  isAdmin,
  isFacultyOrAdmin,
  ownsStudent,
} = require("../middleware/authMiddleware");

// GET ALL STUDENTS
router.get(
  "/",
  verifyToken,
  isFacultyOrAdmin,
  async (req, res) => {
  try {
    const students = await Student.find().sort({ createdAt: -1 });

    res.status(200).json(students);
  } catch (error) {
    console.error("GET STUDENTS ERROR:", error);

    res.status(500).json({
      message: "Failed to fetch students",
    });
  }
});





// GET ONE STUDENT BY STUDENT ID
router.get(
  "/count",
  verifyToken,
  async (req, res) => {
    try {
      const count = await Student.countDocuments();

      res.status(200).json({
        success: true,
        count,
      });
    } catch (error) {
      console.error("GET STUDENTS COUNT ERROR:", error);

      res.status(500).json({
        success: false,
        message: "Failed to fetch student count",
      });
    }
  }
);

router.get(
  "/:studentId",
  verifyToken,
  ownsStudent("studentId"),
  async (req, res) => {
  try {
    const studentId =
      req.params.studentId.trim().toUpperCase();

    const student = await Student.findOne({
      studentId,
    });

    if (!student) {
      return res.status(404).json({
        message: "Student not found",
      });
    }

    res.status(200).json({
      student,
    });
  } catch (error) {
    console.error(
      "GET STUDENT BY ID ERROR:",
      error
    );

    res.status(500).json({
      message: "Failed to fetch student",
    });
  }
});
// ADD STUDENT
router.post(
  "/",
  verifyToken,
  isAdmin,
  async (req, res) => {
  try {
    let {
      studentId,
      name,
      department,
      year,
      section,
      program,
      semester,
      academicYear,
      classLabel,
      cgpa,
      phone,
    } = req.body;

    // Clean values
    studentId = studentId?.trim().toUpperCase();
    name = name?.trim();
    department = department?.trim().toUpperCase();
    section = section?.trim().toUpperCase() || "";
    program = program?.trim().toUpperCase() || "";
    semester = semester?.toString().trim() || "";
    academicYear = academicYear?.trim() || "";
    classLabel = classLabel?.trim().toUpperCase() || "";

    // Phone is optional
    phone = phone?.trim() || "";

    // Convert "I Year" -> "I"
    if (year) {
      year = year.replace(/\s*Year\s*/i, "").trim().toUpperCase();
    }

    cgpa = Number(cgpa);

    // Validation
    // Phone is NOT required
    if (!studentId || !name || !department || !year) {
      return res.status(400).json({
        message: "Student ID, name, department and year are required",
      });
    }

    if (!["I", "II", "III", "IV"].includes(year)) {
      return res.status(400).json({
        message: "Invalid year. Use I, II, III or IV.",
      });
    }

    if (section && !/^[A-Z0-9]{1,10}$/.test(section)) {
      return res.status(400).json({
        message: "Invalid section. Use blank or 1-10 letters/numbers.",
      });
    }

    if (Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
      return res.status(400).json({
        message: "CGPA must be between 0 and 10",
      });
    }

    // Validate phone ONLY when provided
    if (phone && !/^[0-9]{10}$/.test(phone)) {
      return res.status(400).json({
        message: "Phone number must contain exactly 10 digits",
      });
    }

    // Check duplicate Student ID
    const existingStudent = await Student.findOne({ studentId });

    if (existingStudent) {
      return res.status(409).json({
        message: `Student ID ${studentId} already exists`,
      });
    }

    // Create student
    const student = await Student.create({
      studentId,
      name,
      department,
      year,
      section,
      program,
      semester,
      academicYear,
      classLabel,
      cgpa,
      phone,
    });

    console.log("Student created:", student);

    res.status(201).json({
      message: "Student added successfully",
      student,
    });
  } catch (error) {
    console.error("ADD STUDENT ERROR:", error);

    res.status(500).json({
      message: "Failed to add student",
    });
  }
});

// UPDATE STUDENT
router.put(
  "/:id",
  verifyToken,
  isAdmin,
  async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({
        message: "Student not found",
      });
    }

    let {
      studentId,
      name,
      department,
      year,
      section,
      program,
      semester,
      academicYear,
      classLabel,
      cgpa,
      phone,
    } = req.body;

    year = year?.replace(/\s*Year\s*/i, "").trim().toUpperCase();
    section = section?.trim().toUpperCase() || "";
    program = program?.trim().toUpperCase() || "";
    semester = semester?.toString().trim() || "";
    academicYear = academicYear?.trim() || "";
    classLabel = classLabel?.trim().toUpperCase() || "";

    if (section && !/^[A-Z0-9]{1,10}$/.test(section)) {
      return res.status(400).json({
        message: "Invalid section. Use blank or 1-10 letters/numbers.",
      });
    }

    student.studentId = studentId?.trim().toUpperCase();
    student.name = name?.trim();
    student.department = department?.trim().toUpperCase();
    student.year = year;
    student.section = section;
    student.program = program;
    student.semester = semester;
    student.academicYear = academicYear;
    student.classLabel = classLabel;
    student.cgpa = Number(cgpa);

    // Phone is optional
    student.phone = phone?.trim() || "";

    await student.save();

    res.status(200).json({
      message: "Student updated successfully",
      student,
    });
  } catch (error) {
    console.error("UPDATE STUDENT ERROR:", error);

    res.status(500).json({
      message: "Failed to update student",
    });
  }
});

// DELETE STUDENT
router.delete(
  "/:id",
  verifyToken,
  isAdmin,
  async (req, res) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);

    if (!student) {
      return res.status(404).json({
        message: "Student not found",
      });
    }

    res.status(200).json({
      message: "Student deleted successfully",
    });
  } catch (error) {
    console.error("DELETE STUDENT ERROR:", error);

    res.status(500).json({
      message: "Failed to delete student",
    });
  }
});

module.exports = router;