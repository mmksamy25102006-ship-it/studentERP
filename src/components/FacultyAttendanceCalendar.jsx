import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaCalendarAlt,
  FaChevronLeft,
  FaChevronRight,
  FaSyncAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaMinusCircle,
  FaInfoCircle,
} from "react-icons/fa";
import API from "../api";
import { useAuth } from "../context/AuthContext";
import "./FacultyAttendanceCalendar.css";

const pad = (n) => String(n).padStart(2, "0");
const toDateString = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

const FacultyAttendanceCalendar = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const facultyId = user?.facultyId || localStorage.getItem("facultyId") || "";

  const [assignments, setAssignments] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [monthData, setMonthData] = useState({ days: {} });
  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [error, setError] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [dayDetails, setDayDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  const todayStr = useMemo(() => toDateString(new Date()), []);

  const selectedAssignment = useMemo(
    () => assignments.find((a) => String(a._id) === String(selectedAssignmentId)) || null,
    [assignments, selectedAssignmentId]
  );

  const loadAssignments = useCallback(async () => {
    if (!facultyId) {
      setAssignments([]);
      setLoadingAssignments(false);
      setError("Your account has no faculty ID. Contact the admin.");
      return;
    }
    try {
      setLoadingAssignments(true);
      setError("");
      const res = await API.get(`/faculty-subjects/faculty/${encodeURIComponent(facultyId)}`);
      const list = Array.isArray(res.data?.subjects) ? res.data.subjects : [];
      setAssignments(list);
      setSelectedAssignmentId((prev) => {
        if (prev && list.some((a) => String(a._id) === String(prev))) return prev;
        return list[0]?._id ? String(list[0]._id) : "";
      });
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load faculty subject assignments.");
      setAssignments([]);
      setSelectedAssignmentId("");
    } finally {
      setLoadingAssignments(false);
    }
  }, [facultyId]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const loadMonth = useCallback(async () => {
    if (!selectedAssignmentId) {
      setMonthData({ days: {} });
      return;
    }
    try {
      setLoadingMonth(true);
      setError("");
      const month = monthValue(viewDate);
      const res = await API.get("/attendance/calendar", {
        params: { month, assignmentId: selectedAssignmentId },
      });
      setMonthData({
        month: res.data?.month || month,
        from: res.data?.from,
        to: res.data?.to,
        days: res.data?.days || {},
      });
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load attendance calendar.");
      setMonthData({ days: {} });
    } finally {
      setLoadingMonth(false);
    }
  }, [selectedAssignmentId, viewDate]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  const loadDayDetails = useCallback(async (dateStr) => {
    if (!selectedAssignmentId || !dateStr) return;
    try {
      setLoadingDetails(true);
      setDetailsError("");
      const res = await API.get("/attendance/day", {
        params: { date: dateStr, assignmentId: selectedAssignmentId },
      });
      setDayDetails(res.data);
    } catch (err) {
      setDetailsError(err.response?.data?.message || "Unable to load attendance details.");
      setDayDetails(null);
    } finally {
      setLoadingDetails(false);
    }
  }, [selectedAssignmentId]);

  const handlePrevMonth = () => {
    setSelectedDate("");
    setDayDetails(null);
    setDetailsError("");
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setSelectedDate("");
    setDayDetails(null);
    setDetailsError("");
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  };

  const openMarkingPage = (dateStr) => {
    if (!selectedAssignment) return;
    const params = new URLSearchParams({
      date: dateStr,
      assignmentId: String(selectedAssignment._id),
      subject: selectedAssignment.subject || "",
      semester: selectedAssignment.semester || "",
      section: selectedAssignment.section || "",
      department: selectedAssignment.department || "",
      year: selectedAssignment.year || "",
    });
    navigate(`/faculty/attendance?${params.toString()}`);
  };

  const handleDayClick = (dateStr) => {
    if (!dateStr || !selectedAssignment) return;
    if (dateStr > todayStr) return; // future neutral

    const recorded = Boolean(monthData.days?.[dateStr]?.recorded);
    if (recorded) {
      setSelectedDate(dateStr);
      loadDayDetails(dateStr);
    } else {
      openMarkingPage(dateStr);
    }
  };

  const calendarCells = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i += 1) cells.push({ key: `e-${i}`, empty: true });
    for (let day = 1; day <= lastDate; day += 1) {
      const dateStr = `${year}-${pad(month + 1)}-${pad(day)}`;
      const info = monthData.days?.[dateStr];
      const recorded = Boolean(info?.recorded);
      const future = dateStr > todayStr;
      const status = future ? "future" : recorded ? "recorded" : "missing";
      cells.push({ key: dateStr, empty: false, day, dateStr, status, info, future, recorded });
    }
    return cells;
  }, [viewDate, monthData, todayStr]);

  const monthLabel = viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const selectedAssignmentLabel = selectedAssignment
    ? [selectedAssignment.subject, selectedAssignment.semester, selectedAssignment.section ? `Sec ${selectedAssignment.section}` : null, selectedAssignment.year ? `Year ${selectedAssignment.year}` : null, selectedAssignment.department].filter(Boolean).join(" • ")
    : "No assignment selected";

  return (
    <div className="faculty-attendance-calendar">
      <div className="facal-header">
        <div className="facal-title-wrap">
          <div className="facal-title-icon"><FaCalendarAlt /></div>
          <div>
            <span className="facal-kicker">ATTENDANCE RECORD</span>
            <h2>Attendance Calendar</h2>
            <p>Green means attendance was recorded for the selected assignment. Red means no record found. Future dates stay neutral.</p>
          </div>
        </div>
        <button type="button" className="facal-refresh-btn" onClick={loadMonth} disabled={loadingMonth || !selectedAssignmentId}>
          <FaSyncAlt className={loadingMonth ? "facal-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && <div className="facal-message facal-message-error">{error}</div>}

      <div className="facal-controls">
        <label className="facal-field">
          <span>CLASS / SUBJECT ASSIGNMENT</span>
          <select
            value={selectedAssignmentId}
            onChange={(e) => {
              setSelectedAssignmentId(e.target.value);
              setSelectedDate("");
              setDayDetails(null);
              setDetailsError("");
            }}
            disabled={loadingAssignments || assignments.length === 0}
          >
            {loadingAssignments && <option value="">Loading assignments...</option>}
            {!loadingAssignments && assignments.length === 0 && <option value="">No active assignments</option>}
            {!loadingAssignments && assignments.map((a) => (
              <option key={a._id} value={a._id}>
                {a.subject} — {a.semester}{a.section ? ` — Sec ${a.section}` : ""}{a.department ? ` — ${a.department}` : ""}{a.year ? ` — Year ${a.year}` : ""}
              </option>
            ))}
          </select>
        </label>

        <div className="facal-context">
          <span className="facal-context-label">SELECTED CONTEXT</span>
          <strong>{selectedAssignmentLabel}</strong>
          <small>
            {selectedAssignment
              ? `Faculty: ${user?.name || "You"} (${selectedAssignment.facultyId || facultyId})`
              : "Assign subjects to this faculty to view calendar status."}
          </small>
        </div>
      </div>

      <div className="facal-calendar-card">
        <div className="facal-month-nav">
          <button type="button" className="facal-nav-btn" onClick={handlePrevMonth} aria-label="Previous month">
            <FaChevronLeft />
          </button>
          <div className="facal-month-label">
            <strong>{monthLabel}</strong>
            <span>{loadingMonth ? "Loading status..." : "Monthly attendance status"}</span>
          </div>
          <button type="button" className="facal-nav-btn" onClick={handleNextMonth} aria-label="Next month">
            <FaChevronRight />
          </button>
        </div>

        <div className="facal-weekdays">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="facal-weekday">{d}</div>
          ))}
        </div>

        <div className="facal-grid">
          {calendarCells.map((cell) => {
            if (cell.empty) return <div key={cell.key} className="facal-cell facal-cell-empty" aria-hidden="true" />;
            const isToday = cell.dateStr === todayStr;
            const isSelected = cell.dateStr === selectedDate;
            const label = cell.status === "recorded"
              ? `Attendance recorded on ${cell.dateStr}`
              : cell.status === "missing"
                ? `No attendance record on ${cell.dateStr}. Click to mark attendance.`
                : `Future date ${cell.dateStr}`;
            return (
              <button
                type="button"
                key={cell.key}
                className={[
                  "facal-cell",
                  `facal-cell-${cell.status}`,
                  isToday ? "facal-cell-today" : "",
                  isSelected ? "facal-cell-selected" : "",
                ].filter(Boolean).join(" ")}
                onClick={() => handleDayClick(cell.dateStr)}
                disabled={!selectedAssignment || cell.future}
                title={label}
                aria-label={label}
              >
                <span className="facal-day-num">{cell.day}</span>
                <span className="facal-day-dot" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        <div className="facal-legend">
          <span className="facal-legend-item"><i className="facal-dot facal-dot-recorded" /><FaCheckCircle /> Recorded</span>
          <span className="facal-legend-item"><i className="facal-dot facal-dot-missing" /><FaTimesCircle /> Not recorded</span>
          <span className="facal-legend-item"><i className="facal-dot facal-dot-future" /><FaMinusCircle /> Future / neutral</span>
        </div>
        <p className="facal-note">
          <FaInfoCircle />
          Status is based on actual attendance records for the authenticated faculty and selected subject assignment. Older records without class/section/semester metadata are matched by faculty and subject.
        </p>
      </div>

      <div className="facal-details">
        <div className="facal-details-header">
          <div>
            <span className="facal-kicker">DATE DETAILS</span>
            <h3>{selectedDate ? `Attendance on ${selectedDate}` : "Select a date"}</h3>
          </div>
          {selectedDate && selectedAssignment && (
            <button type="button" className="facal-open-btn" onClick={() => openMarkingPage(selectedDate)}>
              Open Attendance Page
            </button>
          )}
        </div>

        {!selectedDate && <p className="facal-details-empty">Click a green date to view details, or a red date to mark attendance for that day.</p>}
        {selectedDate && loadingDetails && <p className="facal-details-empty">Loading attendance details...</p>}
        {selectedDate && detailsError && <div className="facal-message facal-message-error">{detailsError}</div>}

        {selectedDate && !loadingDetails && dayDetails && (
          <>
            <div className="facal-summary-grid">
              <div className="facal-summary-card"><span>Total marked</span><strong>{dayDetails.summary?.totalMarked ?? 0}</strong></div>
              <div className="facal-summary-card present"><span>Present</span><strong>{dayDetails.summary?.present ?? 0}</strong></div>
              <div className="facal-summary-card absent"><span>Absent</span><strong>{dayDetails.summary?.absent ?? 0}</strong></div>
              <div className="facal-summary-card"><span>Periods</span><strong>{(dayDetails.summary?.periods || []).join(", ") || "-"}</strong></div>
            </div>

            <div className="facal-detail-meta">
              <span><strong>Subject:</strong> {dayDetails.assignment?.subject || "-"}</span>
              <span><strong>Semester:</strong> {dayDetails.assignment?.semester || "-"}</span>
              <span><strong>Section:</strong> {dayDetails.assignment?.section || "-"}</span>
              <span><strong>Year/Dept:</strong> {[dayDetails.assignment?.year, dayDetails.assignment?.department].filter(Boolean).join(" / ") || "-"}</span>
            </div>

            <div className="facal-table-wrap">
              <table className="facal-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Student ID</th>
                    <th>Name</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(dayDetails.attendance || []).length === 0 ? (
                    <tr><td colSpan="4" className="facal-empty-row">No attendance records found for this date.</td></tr>
                  ) : (
                    dayDetails.attendance.map((r, idx) => (
                      <tr key={r._id || `${r.studentId}-${r.period}-${idx}`}>
                        <td>{r.period}</td>
                        <td>{r.studentId || r.rollNo || "-"}</td>
                        <td>{r.name || "-"}</td>
                        <td>
                          <span className={`facal-status-pill ${String(r.status).toLowerCase() === "present" ? "present" : "absent"}`}>
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default FacultyAttendanceCalendar;
