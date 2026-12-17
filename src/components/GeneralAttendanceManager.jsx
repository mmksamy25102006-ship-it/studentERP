import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaCalendarCheck,
  FaCheckCircle,
  FaChevronRight,
  FaClipboardList,
  FaHistory,
  FaInfoCircle,
  FaSave,
  FaShieldAlt,
  FaSyncAlt,
  FaTimes,
  FaTimesCircle,
  FaUsers,
} from "react-icons/fa";

import API from "../api";
import { useAuth } from "../context/AuthContext";
import "../pages/faculty/FacultyGeneralAttendance.css";

const todayString = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const titleCaseStatus = (v) =>
  String(v || "").toLowerCase() === "present" ? "Present" : "Absent";

const GeneralAttendanceManager = ({ mode = "faculty", lockedDepartment = "" }) => {
  const { user } = useAuth();
  const isHodMode = mode === "hod";
  const pageLabel = isHodMode ? "HOD General Attendance" : "General Attendance";

  const [view, setView] = useState("entry");
  const [meta, setMeta] = useState({ departments: [], years: [], sections: [], semesters: [], subjects: [], subjectsByContext: [], academicYears: [], periods: [] });
  const [filters, setFilters] = useState({
    department: lockedDepartment || "",
    academicYear: "",
    year: "",
    section: "",
    semester: "",
    subject: "",
    date: todayString(),
    period: "",
  });
  const [students, setStudents] = useState([]);
  const [assignedFaculty, setAssignedFaculty] = useState({ assignedFacultyId: "", assignedFacultyName: "" });
  const [regularFacultyId, setRegularFacultyId] = useState("");
  const [duplicate, setDuplicate] = useState(null);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const [myHistory, setMyHistory] = useState([]);
  const [authorizedHistory, setAuthorizedHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyFilters, setHistoryFilters] = useState({ department: lockedDepartment || "", academicYear: "", year: "", section: "", semester: "", subject: "", date: "" });
  const [historyDetail, setHistoryDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const canAuthorizedHistory = useMemo(() => {
    return user?.isPrincipal === true || user?.isHod === true || user?.role === "admin";
  }, [user]);

  const loadMeta = useCallback(async () => {
    setLoadingMeta(true);
    try {
      const { data } = await API.get("/general-attendance/meta");
      if (data?.success) {
        setMeta(data.meta || {});
      } else {
        throw new Error(data?.message || "Unable to load options");
      }
    } catch (error) {
      setMessage({ type: "error", text: error.response?.data?.message || "Unable to load general attendance options." });
    } finally {
      setLoadingMeta(false);
    }
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    if (!lockedDepartment) return;
    setFilters((current) => ({ ...current, department: lockedDepartment, subject: "" }));
    setHistoryFilters((current) => ({ ...current, department: lockedDepartment }));
  }, [lockedDepartment]);

  const subjectOptions = useMemo(() => {
    const exact = (meta.subjectsByContext || []).filter((s) => {
      const deptOk = !filters.department || !s.department || String(s.department).toUpperCase() === String(filters.department).toUpperCase();
      const yearOk = !filters.year || !s.year || s.year === filters.year;
      const secOk = !filters.section || !s.section || String(s.section).toUpperCase() === String(filters.section).toUpperCase();
      const semOk = !filters.semester || !s.semester || s.semester === filters.semester;
      return deptOk && yearOk && secOk && semOk;
    });
    const values = exact.length
      ? exact.map((s) => s.subject)
      : meta.subjects || [];
    return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  }, [meta, filters.department, filters.year, filters.section, filters.semester]);

  const buildQuery = useCallback((source) => {
    const params = new URLSearchParams();
    Object.entries(source || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== "") {
        params.set(key, String(value).trim());
      }
    });
    return params.toString();
  }, []);

  const loadRoster = async () => {
    setMessage(null);
    setStudents([]);
    setDuplicate(null);
    setRegularFacultyId("");

    const required = ["department", "academicYear", "year", "semester", "subject", "date", "period"];
    const missing = required.filter((key) => !String(filters[key] || "").trim());
    if (missing.length) {
      setMessage({ type: "error", text: `Please complete: ${missing.join(", ")}.` });
      return;
    }

    setLoadingRoster(true);
    try {
      const query = buildQuery(filters);
      const [rosterRes, dupRes] = await Promise.all([
        API.get(`/general-attendance/roster?${query}`),
        API.get(`/general-attendance/duplicate-check?${query}`),
      ]);

      if (dupRes.data?.exists) {
        setDuplicate(dupRes.data.submission);
        setMessage({ type: "error", text: "Attendance already exists for this class, subject, date and period. Original submission is unchanged." });
      } else if (rosterRes.data?.success) {
        setStudents((rosterRes.data.students || []).map((s) => ({
          ...s,
          status: "Present",
        })));
        setAssignedFaculty(rosterRes.data.assignedFaculty || {});
        setMessage({ type: "success", text: `${(rosterRes.data.students || []).length} students loaded. Review and mark attendance.` });
      } else {
        throw new Error(rosterRes.data?.message || "Unable to load students");
      }
    } catch (error) {
      const text = error.response?.data?.message || error.message || "Unable to load students for the selected class.";
      setMessage({ type: "error", text });
    } finally {
      setLoadingRoster(false);
    }
  };

  const counts = useMemo(() => {
    const present = students.filter((s) => s.status === "Present").length;
    return { total: students.length, present, absent: students.length - present };
  }, [students]);

  const updateStatus = (studentId, status) => {
    setStudents((current) => current.map((s) => (s.studentId === studentId ? { ...s, status } : s)));
  };

  const markAll = (status) => {
    setStudents((current) => current.map((s) => ({ ...s, status })));
  };

  const submitAttendance = async () => {
    if (duplicate) {
      setMessage({ type: "error", text: "This session already has a submission. Reload with a different date/period/subject." });
      setConfirming(false);
      return;
    }
    if (!students.length) {
      setMessage({ type: "error", text: "No students are loaded." });
      setConfirming(false);
      return;
    }
    if (students.some((s) => !["Present", "Absent"].includes(s.status))) {
      setMessage({ type: "error", text: "Every student must be marked Present or Absent." });
      setConfirming(false);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...filters,
        assignedFacultyId: regularFacultyId || assignedFaculty.assignedFacultyId || "",
        assignedFacultyName: regularFacultyId
          ? (meta.subjectsByContext || []).find((s) => String(s.facultyId).toUpperCase() === String(regularFacultyId).toUpperCase())?.facultyName || regularFacultyId
          : assignedFaculty.assignedFacultyName || "",
        entries: students.map((s) => ({
          studentId: s.studentId,
          rollNo: s.rollNo || s.studentId,
          name: s.name,
          status: s.status,
        })),
      };
      const { data } = await API.post("/general-attendance", payload);
      setMessage({ type: "success", text: data?.message || "General attendance submitted successfully." });
      setConfirming(false);
      setDuplicate({ _id: data?.submission?._id, createdAt: data?.submission?.createdAt });
      await loadMyHistory();
    } catch (error) {
      const text = error.response?.data?.message || error.message || "Unable to submit general attendance.";
      setMessage({ type: "error", text });
      if (error.response?.status === 409) {
        setDuplicate((current) => current || { conflict: true });
      }
      setConfirming(false);
    } finally {
      setSaving(false);
    }
  };

  const loadMyHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const { data } = await API.get("/general-attendance/my-history");
      setMyHistory(data?.submissions || []);
    } catch (error) {
      setMessage({ type: "error", text: error.response?.data?.message || "Unable to load your attendance history." });
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadAuthorizedHistory = async () => {
    if (!canAuthorizedHistory) return;
    setHistoryLoading(true);
    try {
      const query = buildQuery(historyFilters);
      const { data } = await API.get(`/general-attendance/history?${query}`);
      setAuthorizedHistory(data?.submissions || []);
    } catch (error) {
      setMessage({ type: "error", text: error.response?.data?.message || "Unable to load authorized attendance history." });
    } finally {
      setHistoryLoading(false);
    }
  };

  const openDetail = async (id) => {
    setDetailLoading(true);
    setHistoryDetail(null);
    try {
      const { data } = await API.get(`/general-attendance/${id}`);
      setHistoryDetail(data?.submission || null);
    } catch (error) {
      setMessage({ type: "error", text: error.response?.data?.message || "Unable to load submission details." });
    } finally {
      setDetailLoading(false);
    }
  };

  const switchView = (next) => {
    setView(next);
    setMessage(null);
    setConfirming(false);
    if (next === "mine") loadMyHistory();
    if (next === "authorized" && canAuthorizedHistory) loadAuthorizedHistory();
  };

  const renderSelect = (key, label, options, placeholder, extra = {}) => (
    <label className="fgaf-field">
      <span>{label}</span>
      <select
        value={filters[key]}
        onChange={(e) => {
          const value = e.target.value;
          setFilters((current) => ({
            ...current,
            [key]: value,
            ...(key === "department" || key === "year" || key === "semester" ? { subject: "" } : {}),
          }));
        }}
        disabled={loadingMeta}
      >
        <option value="">{placeholder}</option>
        {(options || []).map((option) => (
          <option key={String(option)} value={option}>{option}</option>
        ))}
      </select>
      {extra.note ? <small>{extra.note}</small> : null}
    </label>
  );

  const renderHistoryTable = (list, authorized = false) => (
    <div className="fgaf-table-wrap">
      <table className="fgaf-table">
        <thead>
          <tr>
            <th>Class</th>
            <th>Session</th>
            <th>Submitted by</th>
            <th>Summary</th>
            <th>Submitted at</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.map((row) => (
            <tr key={row._id}>
              <td>
                <strong>{row.department}</strong> / {row.year}
                {row.section ? ` / Sec ${row.section}` : " / Unsectioned"}
                <div className="fgaf-muted">{row.academicYear} · {row.semester}</div>
              </td>
              <td>{row.subject}<div className="fgaf-muted">Date {row.date} · Period {row.period}</div></td>
              <td>
                {row.submittedBy?.name || "Unknown"}
                <div className="fgaf-muted">
                  {row.submittedBy?.role ? String(row.submittedBy.role).toUpperCase() : "FACULTY"}
                  {row.submittedBy?.facultyId ? ` / ${row.submittedBy.facultyId}` : ""}
                </div>
              </td>
              <td>
                <span className="fgaf-pill fgaf-pill-green">{row.presentCount} Present</span>{" "}
                <span className="fgaf-pill fgaf-pill-red">{row.absentCount} Absent</span>
              </td>
              <td>{row.createdAt ? new Date(row.createdAt).toLocaleString() : "-"}</td>
              <td>
                <button type="button" className="fgaf-btn fgaf-btn-ghost" onClick={() => openDetail(row._id)}>
                  View
                </button>
              </td>
            </tr>
          ))}
          {!list.length && (
            <tr>
              <td colSpan="6" className="fgaf-empty">No submissions found.</td>
            </tr>
          )}
        </tbody>
      </table>
      {authorized && list.some((row) => row.assignedFacultyId) ? (
        <p className="fgaf-note"><FaInfoCircle /> Assigned regular faculty is shown in submission details where available.</p>
      ) : null}
    </div>
  );

  return (
    <div className="faculty-general-attendance-page">
      <header className="fgaf-page-header">
        <div className="fgaf-header-left">
          <div className="fgaf-header-icon"><FaCalendarCheck /></div>
          <div>
            <div className="fgaf-breadcrumb">{isHodMode ? "HOD Dashboard" : "Faculty Dashboard"} <FaChevronRight /> General Attendance</div>
            <h1>{pageLabel}</h1>
            <p>
              {isHodMode
                ? `Submit attendance for any class in ${filters.department || "your department"}. Your HOD identity is recorded from the signed-in session.`
                : "Submit attendance for any class. Your identity is recorded from your signed-in session."}
            </p>
          </div>
        </div>
        <div className="fgaf-header-actions">
          <button type="button" className={`fgaf-btn ${view === "entry" ? "fgaf-btn-primary" : "fgaf-btn-ghost"}`} onClick={() => switchView("entry")}>
            <FaClipboardList /> Entry
          </button>
          <button type="button" className={`fgaf-btn ${view === "mine" ? "fgaf-btn-primary" : "fgaf-btn-ghost"}`} onClick={() => switchView("mine")}>
            <FaHistory /> My History
          </button>
          {canAuthorizedHistory ? (
            <button type="button" className={`fgaf-btn ${view === "authorized" ? "fgaf-btn-primary" : "fgaf-btn-ghost"}`} onClick={() => switchView("authorized")}>
              <FaShieldAlt /> Authorized History
            </button>
          ) : null}
        </div>
      </header>

      {message ? (
        <div className={`fgaf-alert fgaf-alert-${message.type}`}>
          {message.type === "success" ? <FaCheckCircle /> : <FaTimesCircle />}
          <span>{message.text}</span>
          <button type="button" onClick={() => setMessage(null)} aria-label="Dismiss"><FaTimes /></button>
        </div>
      ) : null}

      {view === "entry" ? (
        <>
          <section className="fgaf-card">
            <div className="fgaf-card-head">
              <div>
                <h2>Select class session</h2>
                <p>Department, year, semester, subject, date and period identify a unique submission.</p>
              </div>
              <button type="button" className="fgaf-btn fgaf-btn-ghost" onClick={loadMeta} disabled={loadingMeta}>
                <FaSyncAlt /> Refresh options
              </button>
            </div>

            <div className="fgaf-filters">
              {isHodMode ? (
                <label className="fgaf-field">
                  <span>Department</span>
                  <input value={filters.department} readOnly />
                  <small>Fixed to your authenticated HOD department.</small>
                </label>
              ) : renderSelect("department", "Department", meta.departments, "Select department")}
              {renderSelect("academicYear", "Academic Year", meta.academicYears, "Select academic year")}
              {renderSelect("year", "Year", meta.years, "Select year")}
              {renderSelect("section", "Section", meta.sections, "Unsectioned class", { note: "Optional - leave blank for unsectioned classes" })}
              {renderSelect("semester", "Semester", meta.semesters, "Select semester")}
              {renderSelect("subject", "Subject", subjectOptions, "Select configured subject", { note: "Source: existing faculty-subject assignments" })}
              <label className="fgaf-field">
                <span>Regular Faculty (optional)</span>
                <select
                  value={regularFacultyId}
                  onChange={(e) => setRegularFacultyId(e.target.value)}
                  disabled={loadingMeta}
                >
                  <option value="">Auto-detect from class configuration</option>
                  {[...new Map((meta.subjectsByContext || [])
                    .filter((s) => !filters.department || String(s.department).toUpperCase() === String(filters.department).toUpperCase())
                    .filter((s) => !filters.year || s.year === filters.year)
                    .filter((s) => !filters.section || !s.section || String(s.section).toUpperCase() === String(filters.section).toUpperCase())
                    .filter((s) => !filters.semester || s.semester === filters.semester)
                    .filter((s) => !filters.subject || s.subject === filters.subject)
                    .filter((s) => s.facultyId)
                    .map((s) => [String(s.facultyId).toUpperCase(), s]))
                    .values()]
                    .map((s) => (
                      <option key={s.facultyId} value={s.facultyId}>
                        {s.facultyName || s.facultyId}
                      </option>
                    ))}
                </select>
                <small>Optional reference only. Attendance is credited to the signed-in user.</small>
              </label>
              <label className="fgaf-field">
                <span>Date</span>
                <input type="date" value={filters.date} onChange={(e) => setFilters((current) => ({ ...current, date: e.target.value }))} />
              </label>
              {renderSelect("period", "Period", meta.periods, "Select period")}
            </div>

            <div className="fgaf-filter-actions">
              <button type="button" className="fgaf-btn fgaf-btn-primary" onClick={loadRoster} disabled={loadingRoster}>
                <FaUsers /> {loadingRoster ? "Loading..." : "Load students"}
              </button>
            </div>
          </section>

          <p className="fgaf-note">
            <FaInfoCircle />
            Students are loaded from student records using department, year and section. An unsectioned session is accepted only when the class has no configured sections; otherwise a section must be selected.
          </p>

          {duplicate ? (
            <div className="fgaf-alert fgaf-alert-error">
              <FaTimesCircle />
              <span>
                A submission already exists for this session{duplicate.createdAt ? ` at ${new Date(duplicate.createdAt).toLocaleString()}` : ""}. It was not changed. Choose another date/period/subject or view history.
              </span>
            </div>
          ) : null}

          {students.length ? (
            <section className="fgaf-card">
              <div className="fgaf-card-head">
                <div>
                  <h2>Mark attendance</h2>
                  <p>All students must be marked before submission.</p>
                </div>
                <div className="fgaf-bulk-actions">
                  <button type="button" className="fgaf-btn fgaf-btn-green" onClick={() => markAll("Present")}><FaCheckCircle /> All Present</button>
                  <button type="button" className="fgaf-btn fgaf-btn-red" onClick={() => markAll("Absent")}><FaTimesCircle /> All Absent</button>
                </div>
              </div>

              <div className="fgaf-stats">
                <div><span>Total students</span><strong>{counts.total}</strong></div>
                <div><span>Present</span><strong className="fgaf-green">{counts.present}</strong></div>
                <div><span>Absent</span><strong className="fgaf-red">{counts.absent}</strong></div>
              </div>

              <div className="fgaf-table-wrap">
                <table className="fgaf-table">
                  <thead>
                    <tr>
                      <th>Roll No</th>
                      <th>Name</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.studentId}>
                        <td>{s.rollNo || s.studentId}<div className="fgaf-muted">{s.studentId}</div></td>
                        <td>{s.name || "-"}</td>
                        <td>
                          <div className="fgaf-status-actions">
                            <button
                              type="button"
                              className={`fgaf-btn fgaf-btn-sm ${s.status === "Present" ? "fgaf-btn-green" : "fgaf-btn-ghost"}`}
                              onClick={() => updateStatus(s.studentId, "Present")}
                            >
                              <FaCheckCircle /> Present
                            </button>
                            <button
                              type="button"
                              className={`fgaf-btn fgaf-btn-sm ${s.status === "Absent" ? "fgaf-btn-red" : "fgaf-btn-ghost"}`}
                              onClick={() => updateStatus(s.studentId, "Absent")}
                            >
                              <FaTimesCircle /> Absent
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="fgaf-submit-bar">
                <div>
                  <strong>Submitting as:</strong> {user?.name || "Signed-in faculty"}{" "}
                  <span className="fgaf-muted">({user?.facultyId || "No faculty ID on account"})</span>
                  {assignedFaculty.assignedFacultyId ? (
                    <div className="fgaf-muted">Regular assigned faculty: {assignedFaculty.assignedFacultyName || assignedFaculty.assignedFacultyId}</div>
                  ) : null}
                </div>
                <button type="button" className="fgaf-btn fgaf-btn-primary" onClick={() => setConfirming(true)} disabled={!!duplicate}>
                  <FaSave /> Review & submit
                </button>
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      {view === "mine" ? (
        <section className="fgaf-card">
          <div className="fgaf-card-head">
            <div>
              <h2>My submissions</h2>
              <p>Original submissions are immutable and shown exactly as recorded.</p>
            </div>
            <button type="button" className="fgaf-btn fgaf-btn-ghost" onClick={loadMyHistory} disabled={historyLoading}><FaSyncAlt /> Refresh</button>
          </div>
          {renderHistoryTable(myHistory)}
        </section>
      ) : null}

      {view === "authorized" && canAuthorizedHistory ? (
        <section className="fgaf-card">
          <div className="fgaf-card-head">
            <div>
                <h2>{isHodMode ? "Department attendance history" : "Authorized attendance history"}</h2>
                <p>{user?.isPrincipal || user?.role === "admin" ? "Institution-wide history." : `Department history: ${user?.department || "not set"}`}</p>
            </div>
            <button type="button" className="fgaf-btn fgaf-btn-primary" onClick={loadAuthorizedHistory} disabled={historyLoading}>
              <FaHistory /> Load history
            </button>
          </div>
          <div className="fgaf-filters fgaf-filters-history">
            <label className="fgaf-field"><span>Department</span><input value={historyFilters.department} onChange={(e) => setHistoryFilters((c) => ({ ...c, department: e.target.value }))} placeholder="Filter department" /></label>
            <label className="fgaf-field"><span>Academic Year</span><input value={historyFilters.academicYear} onChange={(e) => setHistoryFilters((c) => ({ ...c, academicYear: e.target.value }))} placeholder="e.g. 2026-27" /></label>
            <label className="fgaf-field"><span>Year</span><select value={historyFilters.year} onChange={(e) => setHistoryFilters((c) => ({ ...c, year: e.target.value }))}><option value="">All</option>{(meta.years || []).map((y) => <option key={y}>{y}</option>)}</select></label>
            <label className="fgaf-field"><span>Section</span><select value={historyFilters.section} onChange={(e) => setHistoryFilters((c) => ({ ...c, section: e.target.value }))}><option value="">All</option>{(meta.sections || []).map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="fgaf-field"><span>Semester</span><select value={historyFilters.semester} onChange={(e) => setHistoryFilters((c) => ({ ...c, semester: e.target.value }))}><option value="">All</option>{(meta.semesters || []).map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="fgaf-field"><span>Subject</span><input value={historyFilters.subject} onChange={(e) => setHistoryFilters((c) => ({ ...c, subject: e.target.value }))} placeholder="Filter subject" /></label>
            <label className="fgaf-field"><span>Date</span><input type="date" value={historyFilters.date} onChange={(e) => setHistoryFilters((c) => ({ ...c, date: e.target.value }))} /></label>
          </div>
          {renderHistoryTable(authorizedHistory, true)}
        </section>
      ) : null}

      {confirming ? (
        <div className="fgaf-modal-backdrop" role="presentation" onClick={() => setConfirming(false)}>
          <div className="fgaf-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="fgaf-modal-head">
              <div><h2>Confirm attendance submission</h2><p>This creates an immutable original record. It cannot be silently overwritten.</p></div>
              <button type="button" className="fgaf-icon-btn" onClick={() => setConfirming(false)} aria-label="Close"><FaTimes /></button>
            </div>
            <div className="fgaf-summary">
              <div><span>Class</span><strong>{filters.department} / {filters.year}{filters.section ? ` / ${filters.section}` : " / Unsectioned"}</strong></div>
              <div><span>Academic Year</span><strong>{filters.academicYear}</strong></div>
              <div><span>Semester / Subject</span><strong>{filters.semester} / {filters.subject}</strong></div>
              <div><span>Date / Period</span><strong>{filters.date} / {filters.period}</strong></div>
              <div><span>Present / Absent</span><strong>{counts.present} / {counts.absent}</strong></div>
            </div>
            <div className="fgaf-modal-actions">
              <button type="button" className="fgaf-btn fgaf-btn-ghost" onClick={() => setConfirming(false)}>Cancel</button>
              <button type="button" className="fgaf-btn fgaf-btn-primary" onClick={submitAttendance} disabled={saving}>
                <FaSave /> {saving ? "Submitting..." : "Confirm submission"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {detailLoading ? <div className="fgaf-loading">Loading submission details...</div> : null}

      {historyDetail ? (
        <div className="fgaf-modal-backdrop" role="presentation" onClick={() => setHistoryDetail(null)}>
          <div className="fgaf-modal fgaf-modal-wide" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="fgaf-modal-head">
              <div>
                <h2>Submission details</h2>
                <p>{historyDetail.department} / {historyDetail.year}{historyDetail.section ? ` / ${historyDetail.section}` : " / Unsectioned"} · {historyDetail.subject}</p>
              </div>
              <button type="button" className="fgaf-icon-btn" onClick={() => setHistoryDetail(null)} aria-label="Close"><FaTimes /></button>
            </div>
            <div className="fgaf-summary">
              <div><span>Academic Year</span><strong>{historyDetail.academicYear}</strong></div>
              <div><span>Semester</span><strong>{historyDetail.semester}</strong></div>
              <div><span>Date / Period</span><strong>{historyDetail.date} / {historyDetail.period}</strong></div>
                <div><span>Submitted by</span><strong>{historyDetail.submittedBy?.name || "Unknown"} ({String(historyDetail.submittedBy?.role || "faculty").toUpperCase()}{historyDetail.submittedBy?.facultyId ? ` / ${historyDetail.submittedBy.facultyId}` : ""})</strong></div>
              <div><span>Regular faculty</span><strong>{historyDetail.assignedFacultyName || historyDetail.assignedFacultyId || "Not assigned"}</strong></div>
              <div><span>Submitted at</span><strong>{historyDetail.createdAt ? new Date(historyDetail.createdAt).toLocaleString() : "-"}</strong></div>
            </div>
            <div className="fgaf-table-wrap fgaf-detail-table">
              <table className="fgaf-table">
                <thead><tr><th>Student ID</th><th>Name</th><th>Status</th></tr></thead>
                <tbody>
                  {(historyDetail.entries || []).map((e) => (
                    <tr key={e.studentId}>
                      <td>{e.rollNo || e.studentId}<div className="fgaf-muted">{e.studentId}</div></td>
                      <td>{e.name || "-"}</td>
                      <td><span className={`fgaf-pill ${e.status === "Present" ? "fgaf-pill-green" : "fgaf-pill-red"}`}>{titleCaseStatus(e.status)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default GeneralAttendanceManager;
