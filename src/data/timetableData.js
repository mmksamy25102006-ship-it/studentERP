// src/data/timetableData.js
// Static 5-period attendance configuration. Kept independent of the
// dynamic timetable API so the existing FacultyAttendance subject
// selection and save workflow continue to work unchanged.

export const DEFAULT_TIMETABLE_CONFIG = {
  academicYear: "2026-2027",
  semesterType: "ODD",
  workingHours: { start: "08:30", end: "13:00" },
  periodMinutes: 51,
  breakMinutes: 15,
  breakAfterPeriod: 2,
  periods: [
    { period: 1, label: "P1", start: "08:30", end: "09:21" },
    { period: 2, label: "P2", start: "09:21", end: "10:12" },
    { period: 3, label: "P3", start: "10:27", end: "11:18" },
    { period: 4, label: "P4", start: "11:18", end: "12:09" },
    { period: 5, label: "P5", start: "12:09", end: "13:00" },
  ],
  break: {
    label: "Break",
    start: "10:12",
    end: "10:27",
    afterPeriod: 2,
  },
};

export const timings = [
  "08:30 - 09:21",
  "09:21 - 10:12",
  "10:12 - 10:27",
  "10:27 - 11:18",
  "11:18 - 12:09",
  "12:09 - 13:00",
];

const periodSubjects = ["P1", "P2", "Break", "P3", "P4", "P5"];

const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export const timetable = days.map((day) => ({
  day,
  periods: [...periodSubjects],
}));
