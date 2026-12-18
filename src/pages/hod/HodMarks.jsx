import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaBookOpen,
  FaChartLine,
  FaExclamationTriangle,
  FaSearch,
  FaSyncAlt,
} from "react-icons/fa";

import API from "../../api";
import useAuth from "../../hooks/useAuth";
import "./HodMarks.css";

const SEMESTERS = [
  "Semester I",
  "Semester II",
  "Semester III",
  "Semester IV",
  "Semester V",
  "Semester VI",
];

const YEARS = ["I", "II", "III", "IV"];

const ASSESSMENTS = [
  { value: "all", label: "All Assessments" },
  { value: "internal1", label: "Internal 1 (20)" },
  { value: "internal2", label: "Internal 2 (20)" },
  { value: "assignment", label: "Assignment (10)" },
  { value: "lab", label: "Lab (25)" },
  { value: "total", label: "Total (75)" },
];

const maxFor = (assessment) => {
  if (assessment === "internal1" || assessment === "internal2") return 20;
  if (assessment === "assignment") return 10;
  if (assessment === "lab") return 25;
  return 75;
};

const calcTotal = (subject) =>
  Number(subject.internal1 || 0) +
  Number(subject.internal2 || 0) +
  Number(subject.assignment || 0) +
  Number(subject.lab || 0);

const valueFor = (subject, assessment) => {
  if (assessment === "internal1") return Number(subject.internal1 || 0);
  if (assessment === "internal2") return Number(subject.internal2 || 0);
  if (assessment === "assignment") return Number(subject.assignment || 0);
  if (assessment === "lab") return Number(subject.lab || 0);
  return calcTotal(subject);
};

const normalize = (v) => String(v || "").trim().toLowerCase();

const HodMarks = () => {
  const { user } = useAuth();
  const department = user?.department || "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [records, setRecords] = useState([]);

  const [search, setSearch] = useState("");
  const [year, setYear] = useState("");
  const [section, setSection] = useState("");
  const [semester, setSemester] = useState("");
  const [subject, setSubject] = useState("");
  const [assessment, setAssessment] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (year) params.year = year;
      if (section) params.section = section;
      if (semester) params.semester = semester;
      if (subject) params.subject = subject;
      if (search.trim()) params.q = search.trim();

      const res = await API.get("/marks/department/mine", { params });
      setRecords(Array.isArray(res.data?.marks) ? res.data.marks : []);
    } catch (err) {
      console.error("HOD MARKS LOAD ERROR:", err);
      setRecords([]);
      setError(
        err.response?.status === 403
          ? "This account does not have Head of Department access."
          : err.response?.data?.message || "Unable to load department marks."
      );
    } finally {
      setLoading(false);
    }
  }, [search, section, semester, subject, year]);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    const q = normalize(search);
    const out = [];

    for (const mark of records) {
      const student = mark.student || {};
      const studentName = student.name || mark.name || "";
      const rollNo = student.studentId || mark.rollNo || "";
      const studentYear = student.year || "";
      const studentSection = student.section || "";
      const markSemester = mark.semester || "";

      if (year && studentYear !== year) continue;
      if (section && normalize(studentSection) !== normalize(section)) continue;
      if (semester && markSemester !== semester) continue;
      if (q) {
        const hay = `${studentName} ${rollNo}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      const subjects = Array.isArray(mark.subjects) ? mark.subjects : [];
      for (const sub of subjects) {
        if (subject && normalize(sub.subject) !== normalize(subject)) continue;
        out.push({
          key: `${mark._id}-${sub.subject}-${markSemester}-${rollNo}`,
          rollNo,
          studentName,
          year: studentYear,
          section: studentSection,
          semester: markSemester,
          subject: sub.subject || "",
          facultyName: sub.facultyName || "",
          internal1: Number(sub.internal1 || 0),
          internal2: Number(sub.internal2 || 0),
          assignment: Number(sub.assignment || 0),
          lab: Number(sub.lab || 0),
          total: calcTotal(sub),
          grade: sub.grade || "-",
        });
      }
    }

    out.sort((a, b) => {
      return (
        a.year.localeCompare(b.year) ||
        a.section.localeCompare(b.section) ||
        a.rollNo.localeCompare(b.rollNo) ||
        a.semester.localeCompare(b.semester) ||
        a.subject.localeCompare(b.subject)
      );
    });
    return out;
  }, [records, search, year, section, semester, subject]);

  const subjectOptions = useMemo(() => {
    const set = new Set();
    for (const mark of records) {
      for (const sub of mark.subjects || []) {
        if (sub.subject) set.add(sub.subject);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [records]);

  const sectionOptions = useMemo(() => {
    const set = new Set();
    for (const mark of records) {
      const sec = mark.student?.section;
      if (sec) set.add(String(sec).trim().toUpperCase());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [records]);

  const stats = useMemo(() => {
    const students = new Set(rows.map((r) => r.rollNo).filter(Boolean));
    const subjectsSet = new Set(rows.map((r) => r.subject).filter(Boolean));
    return {
      students: students.size,
      records: rows.length,
      subjects: subjectsSet.size,
    };
  }, [rows]);

  const assessmentMax = maxFor(assessment);

  return (
    <div className="hm-page">
      <div className="hm-header">
        <div>
          <h1>
            <FaChartLine /> Department Marks
          </h1>
          <p>
            {department
              ? `Read-only marks view for ${department}`
              : "Read-only department marks view"}
          </p>
        </div>
        <button type="button" className="hm-refresh" onClick={load} disabled={loading}>
          <FaSyncAlt className={loading ? "hm-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="hm-notice error">
          <FaExclamationTriangle />
          <span>{error}</span>
        </div>
      )}

      <div className="hm-stats">
        <div className="hm-stat">
          <span>Students</span>
          <strong>{stats.students}</strong>
        </div>
        <div className="hm-stat">
          <span>Mark Records</span>
          <strong>{stats.records}</strong>
        </div>
        <div className="hm-stat">
          <span>Subjects</span>
          <strong>{stats.subjects}</strong>
        </div>
      </div>

      <div className="hm-filters">
        <label className="hm-search">
          <FaSearch />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student name or register no"
          />
        </label>

        <select value={year} onChange={(e) => setYear(e.target.value)}>
          <option value="">All Years</option>
          {YEARS.map((y) => (
            <option key={y} value={y}>Year {y}</option>
          ))}
        </select>

        <select value={section} onChange={(e) => setSection(e.target.value)}>
          <option value="">All Sections</option>
          {sectionOptions.map((s) => (
            <option key={s} value={s}>Section {s}</option>
          ))}
        </select>

        <select value={semester} onChange={(e) => setSemester(e.target.value)}>
          <option value="">All Semesters</option>
          {SEMESTERS.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <select value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">All Subjects</option>
          {subjectOptions.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <select value={assessment} onChange={(e) => setAssessment(e.target.value)}>
          {ASSESSMENTS.map((a) => (
            <option key={a.value} value={a.value}>{a.label}</option>
          ))}
        </select>
      </div>

      <div className="hm-card">
        <div className="hm-card-head">
          <div>
            <h2><FaBookOpen /> Internal Marks</h2>
            <p>Read-only. Marks are entered by faculty; HOD can view department records only.</p>
          </div>
        </div>

        {loading ? (
          <div className="hm-state">
            <FaSyncAlt className="hm-spin" />
            <span>Loading department marks...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="hm-state">
            <span>No marks found for the selected filters.</span>
          </div>
        ) : (
          <div className="hm-table-wrap">
            <table className="hm-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Class</th>
                  <th>Semester</th>
                  <th>Subject</th>
                  <th>Faculty</th>
                  {assessment === "all" ? (
                    <>
                      <th>Int 1 <small>/20</small></th>
                      <th>Int 2 <small>/20</small></th>
                      <th>Assign <small>/10</small></th>
                      <th>Lab <small>/25</small></th>
                      <th>Total <small>/75</small></th>
                    </>
                  ) : (
                    <th>Marks <small>/{assessmentMax}</small></th>
                  )}
                  <th>Grade</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key}>
                    <td>
                      <div className="hm-student">
                        <strong>{row.studentName || "Unknown"}</strong>
                        <span>{row.rollNo}</span>
                      </div>
                    </td>
                    <td>
                      <div className="hm-meta">
                        <span>{row.year ? `Year ${row.year}` : "-"}</span>
                        <small>{row.section ? `Section ${row.section}` : "No section"}</small>
                      </div>
                    </td>
                    <td>{row.semester || "-"}</td>
                    <td className="hm-subject">{row.subject}</td>
                    <td>{row.facultyName || <span className="hm-muted">Not available</span>}</td>
                    {assessment === "all" ? (
                      <>
                        <td>{row.internal1}</td>
                        <td>{row.internal2}</td>
                        <td>{row.assignment}</td>
                        <td>{row.lab}</td>
                        <td><strong>{row.total}</strong></td>
                      </>
                    ) : (
                      <td><strong>{valueFor(row, assessment)}</strong></td>
                    )}
                    <td>
                      <span className={`hm-grade hm-grade-${String(row.grade).replace("+", "plus").replace("-", "minus")}`}>
                        {row.grade}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default HodMarks;
