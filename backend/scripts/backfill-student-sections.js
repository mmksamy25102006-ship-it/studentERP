const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "..", ".env") });

const Student = require("../models/Student");

const VALID_SECTION = /^[A-Z0-9]{1,10}$/;

const parseCsv = (filePath) => {
  const lines = fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    return [];
  }

  const header = lines[0]
    .split(",")
    .map((value) => value.trim().toLowerCase());

  const studentIndex = header.indexOf("studentid");
  const sectionIndex = header.indexOf("section");

  if (studentIndex === -1 || sectionIndex === -1) {
    throw new Error("CSV must contain studentId,section headers.");
  }

  return lines.slice(1).map((line) => {
    const cells = line.split(",").map((value) => value.trim());
    return {
      studentId: cells[studentIndex] || "",
      section: (cells[sectionIndex] || "").toUpperCase(),
    };
  });
};

const groupBy = (rows, keyFn) =>
  rows.reduce((groups, row) => {
    const key = keyFn(row) || "(empty)";
    groups[key] = (groups[key] || 0) + 1;
    return groups;
  }, {});

const run = async () => {
  const apply = process.argv.includes("--apply");
  const csvArg = process.argv.find((arg) => arg.startsWith("--csv="));
  const csvPath = csvArg ? csvArg.slice("--csv=".length) : "";

  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not configured in backend/.env");
  }

  const csvRows = csvPath ? parseCsv(csvPath) : [];
  const invalidCsvRows = csvRows.filter(
    (row) => !row.studentId || (row.section && !VALID_SECTION.test(row.section))
  );

  if (invalidCsvRows.length) {
    throw new Error(
      `CSV contains ${invalidCsvRows.length} invalid row(s). Expected studentId and blank/A-Z0-9 section.`
    );
  }

  await mongoose.connect(process.env.MONGO_URI);

  const students = await Student.find({}, "studentId department year section").lean();

  const missing = students.filter(
    (student) =>
      student.section === undefined ||
      student.section === null ||
      student.section === ""
  );

  const report = {
    totalStudents: students.length,
    unassignedStudents: missing.length,
    unassignedByDepartmentYear: groupBy(
      missing,
      (student) => `${student.department} / ${student.year}`
    ),
    sectionCounts: groupBy(students, (student) => student.section),
    csvRowsProvided: csvRows.length,
    mode: apply ? "apply" : "dry-run",
  };

  let normalizedCount = 0;
  let filledMissingCount = 0;
  let csvUpdatedCount = 0;
  const csvUnknownIds = [];

  if (apply) {
    const normalized = students.filter((student) => {
      if (!student.section) return false;
      return student.section !== student.section.trim().toUpperCase();
    });

    for (const student of normalized) {
      const section = student.section.trim().toUpperCase();
      if (!VALID_SECTION.test(section)) {
        throw new Error(
          `Invalid existing section for ${student.studentId}: ${student.section}`
        );
      }
      await Student.updateOne(
        { _id: student._id },
        { $set: { section } }
      );
      normalizedCount += 1;
    }

    const fillResult = await Student.updateMany(
      {
        $or: [
          { section: { $exists: false } },
          { section: null },
        ],
      },
      { $set: { section: "" } }
    );
    filledMissingCount = fillResult.modifiedCount || 0;

    for (const row of csvRows) {
      const result = await Student.updateOne(
        { studentId: row.studentId.toUpperCase() },
        { $set: { section: row.section } }
      );
      if (result.matchedCount === 0) {
        csvUnknownIds.push(row.studentId);
      } else if (result.modifiedCount > 0) {
        csvUpdatedCount += 1;
      }
    }
  }

  console.log(JSON.stringify({
    ...report,
    normalizedCount,
    filledMissingCount,
    csvUpdatedCount,
    csvUnknownIds,
  }, null, 2));

  if (!apply) {
    console.log("Dry run only. No records were changed. Use --apply to write changes.");
  }
};

run()
  .catch((error) => {
    console.error("Student section migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
