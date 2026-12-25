// backend/scripts/seedTimetableFromDataset.js
const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config();

const TimetableConfig = require("../models/TimetableConfig");
const TimetableEntry = require("../models/TimetableEntry");
const FacultyInitialMapping = require("../models/FacultyInitialMapping");
const helpers = require("../utils/timetableHelpers");

const DATASET = path.join(__dirname, "..", "data", "timetable", "cs_odd_2026_2027.dayorders.json");

const seed = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not defined");
  }
  await mongoose.connect(process.env.MONGO_URI);

  const raw = JSON.parse(fs.readFileSync(DATASET, "utf-8"));
  const entries = raw.entries || [];

  await TimetableConfig.findOneAndUpdate(
    { academicYear: "2026-2027", semesterType: "ODD" },
    { ...helpers.DEFAULT_CONFIG, isActive: true },
    { upsert: true, returnDocument: "after" }
  );

  let created = 0;
  let updated = 0;
  for (const item of entries) {
    const key = {
      academicYear: item.academicYear || "2026-2027",
      semesterType: item.semesterType || "ODD",
      classLabel: String(item.classLabel).trim().toUpperCase(),
      dayOrder: Number(item.dayOrder),
      period: Number(item.period),
    };
    const result = await TimetableEntry.findOneAndUpdate(key, { ...item, ...key, isActive: true }, { upsert: true, returnDocument: "after", runValidators: true });
    if (result.createdAt.getTime() === result.updatedAt.getTime()) created++;
    else updated++;
  }

  const initialsSet = new Set();
  for (const e of entries) {
    for (const ini of e.facultyInitials || []) {
      const k = String(ini).trim().toUpperCase();
      if (k) initialsSet.add(k);
    }
  }
  let mappingsCreated = 0;
  for (const initials of Array.from(initialsSet).sort()) {
    const res = await FacultyInitialMapping.updateOne(
      { initials },
      { $setOnInsert: { initials, status: "UNMAPPED" } },
      { upsert: true }
    );
    if (res.upsertedCount) mappingsCreated++;
  }

  console.log(`Timetable seed complete: ${created} created, ${updated} updated, ${mappingsCreated} new faculty initials.`);
  await mongoose.disconnect();
};

seed().catch((err) => {
  console.error("TIMETABLE SEED ERROR:", err);
  process.exit(1);
});
