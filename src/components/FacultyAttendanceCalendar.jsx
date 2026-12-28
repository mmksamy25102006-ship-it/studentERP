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
const norm = (v) => String(v ?? "").trim().toLowerCase();
const normId = (v) => String(v ?? "").trim().toUpperCase();

const contextMatches = (record = {}, assignment = {}) =>
  [
    ["semester", "semester"],
    ["section", "section"],
    ["department", "department"],
    ["year", "year"],
  ].every(([recordKey, assignmentKey]) => {
    const recordValue = norm(record[recordKey]);
    const assignmentValue = norm(assignment[assignmentKey]);
    if (!recordValue || !assignmentValue) return true;
    return recordValue === assignmentValue;
  });

const matchesAssignment = (
  record = {},
  assignment = {},
  expectedPeriods = [],
  dateStr,
  facultyId
) =>
  norm(record.date) === dateStr &&
  normId(record.facultyId) === normId(facultyId) &&
  norm(record.subject) === norm(assignment.subject) &&
  expectedPeriods.includes(Number(record.period)) &&
  contextMatches(record, assignment);

const FacultyAttendanceCalendar = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const facultyId = user?.facultyId || localStorage.getItem("facultyId") || "";

  const [entriesByDate, setEntriesByDate] = useState({});
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [loadingMonth, setLoadingMonth] = useState(true);
  const [error, setError] = useState("");
  const [selectedDate, setSelectedDate] = useState("");

  const todayStr = useMemo(() => toDateString(new Date()), []);

  const assignments = useMemo(() => {
    const grouped = new Map();

    Object.values(entriesByDate).forEach((dayInfo) => {
      (dayInfo?.entries || []).forEach((entry) => {
        const subject = String(entry.subjectName || entry.subjectRaw || "").trim();
        if (!subject) return;

        const classLabel = String(entry.classLabel || "").trim();
        const key = `${norm(subject)}__${norm(classLabel)}`;

        if (!grouped.has(key)) {
          grouped.set(key, {
            _id: key,
            subject,
            classLabel,
            semester: entry.semesterType || "",
            section: entry.section || "",
            department: entry.department || "",
            year: entry.classYear || "",
            periodsByDayOrder: {},
          });
        }

        const dayOrder = Number(entry.dayOrder);
        const assignment = grouped.get(key);

        if (!assignment.periodsByDayOrder[dayOrder]) {
          assignment.periodsByDayOrder[dayOrder] = [];
        }

        const period = Number(entry.period);
        if (!assignment.periodsByDayOrder[dayOrder].includes(period)) {
          assignment.periodsByDayOrder[dayOrder].push(period);
        }
      });
    });

    return Array.from(grouped.values()).map((assignment) => {
      const periodsByDayOrder = {};
      Object.keys(assignment.periodsByDayOrder)
        .sort((a, b) => Number(a) - Number(b))
        .forEach((dayOrder) => {
          periodsByDayOrder[dayOrder] = assignment.periodsByDayOrder[dayOrder].sort((a, b) => a - b);
        });
      return { ...assignment, periodsByDayOrder };
    });
  }, [entriesByDate]);

  const selectedAssignment = useMemo(
    () => assignments.find((a) => String(a._id) === String(selectedAssignmentId)) || null,
    [assignments, selectedAssignmentId]
  );

  useEffect(() => {
    if (!selectedAssignmentId && assignments.length > 0) {
      setSelectedAssignmentId(assignments[0]._id);
    } else if (selectedAssignmentId && !assignments.some((a) => a._id === selectedAssignmentId)) {
      setSelectedAssignmentId(assignments[0]?._id || "");
    }
  }, [assignments, selectedAssignmentId]);

  const loadMonth = useCallback(async () => {
    if (!facultyId) {
      setEntriesByDate({});
      setAttendanceRecords([]);
      setLoadingMonth(false);
      setError("Your account has no faculty ID. Contact the admin.");
      return;
    }

    let active = true;

    try {
      setLoadingMonth(true);
      setError("");

      const year = viewDate.getFullYear();
      const month = viewDate.getMonth();
      const lastDate = new Date(year, month + 1, 0).getDate();
      const dates = Array.from({ length: lastDate }, (_, i) => `${year}-${pad(month + 1)}-${pad(i + 1)}`);
      const nextEntries = {};
      let warning = "";

      for (let i = 0; i < dates.length; i += 8) {
        const batch = dates.slice(i, i + 8);
        const settled = await Promise.all(
          batch.map(async (dateStr) => {
            try {
              const res = await API.get("/timetable/entries", { params: { date: dateStr } });
              return [dateStr, res.data || {}];
            } catch (err) {
              return [dateStr, { error: err.response?.data?.message || "Unable to load timetable." }];
            }
          })
        );

        settled.forEach(([dateStr, data]) => {
          nextEntries[dateStr] = {
            dayOrder: data.dayOrder || null,
            resolution: data.resolution || null,
            entries: Array.isArray(data.entries) ? data.entries : [],
            warning: data.warning || "",
            error: data.error || "",
          };
          if (!warning && (data.warning || data.error)) {
            warning = data.warning || data.error;
          }
        });
      }

      if (!active) return;

      setEntriesByDate(nextEntries);

      try {
        const attendanceRes = await API.get("/attendance");
        if (active) {
          setAttendanceRecords(
            Array.isArray(attendanceRes.data?.attendance)
              ? attendanceRes.data.attendance
              : Array.isArray(attendanceRes.data)
                ? attendanceRes.data
                : []
          );
        }
      } catch (err) {
        if (active) {
          setAttendanceRecords([]);
          setError(err.response?.data?.message || "Unable to load attendance records.");
        }
      }

      if (active && warning) {
        setError((prev) => prev || warning);
      }
    } catch (err) {
      if (active) {
        setError(err.response?.data?.message || "Unable to load attendance calendar.");
        setEntriesByDate({});
      }
    } finally {
      if (active) setLoadingMonth(false);
    }
  }, [facultyId, viewDate]);

  useEffect(() => {
    loadMonth();
  }, [loadMonth]);

  const monthData = useMemo(() => {
    const days = {};

    Object.keys(entriesByDate).forEach((dateStr) => {
      const dayInfo = entriesByDate[dateStr] || {};
      const dayOrder = dayInfo.dayOrder || null;
      const resolution = dayInfo.resolution || null;
      const expectedPeriods = dayOrder && selectedAssignment
        ? selectedAssignment.periodsByDayOrder?.[dayOrder] || []
        : [];

      const matching = selectedAssignment
        ? attendanceRecords.filter((record) =>
            matchesAssignment(record, selectedAssignment, expectedPeriods, dateStr, facultyId)
          )
        : [];

      const recorded = matching.length > 0;
      const periods = [...new Set(matching.map((r) => Number(r.period)).filter(Number.isFinite))].sort((a, b) => a - b);

      days[dateStr] = {
        recorded,
        totalMarked: matching.length,
        present: matching.filter((r) => String(r.status).toLowerCase() === "present").length,
        absent: matching.filter((r) => String(r.status).toLowerCase() === "absent").length,
        periods,
        dayOrder,
        resolution,
        expectedPeriods,
        attendance: matching,
        subject: selectedAssignment?.subject || "",
      };
    });

    return { days };
  }, [entriesByDate, attendanceRecords, selectedAssignment, facultyId]);

  const dayDetails = useMemo(() => {
    if (!selectedDate || !monthData.days?.[selectedDate]) return null;

    const info = monthData.days[selectedDate];

    return {
      assignment: {
        subject: selectedAssignment?.subject || "",
        classLabel: selectedAssignment?.classLabel || "",
        semester: selectedAssignment?.semester || "",
        section: selectedAssignment?.section || "",
        department: selectedAssignment?.department || "",
        year: selectedAssignment?.year || "",
      },
      summary: {
        totalMarked: info.totalMarked,
        present: info.present,
        absent: info.absent,
        periods: info.periods,
      },
      attendance: info.attendance,
    };
  }, [selectedDate, monthData, selectedAssignment]);

  const handlePrevMonth = () => {
    setSelectedDate("");
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setSelectedDate("");
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  };

  const openMarkingPage = (dateStr) => {
    if (!selectedAssignment) return;
    const params = new URLSearchParams({
      date: dateStr,
      subject: selectedAssignment.subject || "",
      semester: selectedAssignment.semester || "",
      section: selectedAssignment.section || "",
      department: selectedAssignment.department || "",
      year: selectedAssignment.year || "",
      classLabel: selectedAssignment.classLabel || "",
      dayOrder: String(entriesByDate[dateStr]?.dayOrder || ""),
    });
    navigate(`/faculty/attendance?${params.toString()}`);
  };

  const handleDayClick = (dateStr) => {
    if (!selectedAssignment || dateStr > todayStr) return;
    const info = monthData.days?.[dateStr];
    if (!info?.expectedPeriods?.length) return;

    if (info.recorded) {
      setSelectedDate(dateStr);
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
      const future = dateStr > todayStr;
      const scheduled = Boolean(info?.expectedPeriods?.length);
      const recorded = Boolean(info?.recorded);
      const status = future || !scheduled ? "future" : recorded ? "recorded" : "missing";
      cells.push({ key: dateStr, empty: false, day, dateStr, status, info, future, recorded, scheduled });
    }
    return cells;
  }, [viewDate, monthData, todayStr]);

  const monthLabel = viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const selectedAssignmentLabel = selectedAssignment
    ? [selectedAssignment.subject, selectedAssignment.classLabel, selectedAssignment.year ? `Year ${selectedAssignment.year}` : null, selectedAssignment.department].filter(Boolean).join(" • ")
    : "No timetable assignment selected";

  return (
    <div className="faculty-attendance-calendar">
      <div className="facal-header">
        <div className="facal-title-wrap">
          <div className="facal-title-icon"><FaCalendarAlt /></div>
          <div>
            <span className="facal-kicker">ATTENDANCE RECORD</span>
            <h2>Attendance Calendar</h2>
            <p>Green means attendance was recorded from your mapped timetable. Red means no record found. Neutral days are future or unscheduled.</p>
          </div>
        </div>
        <button type="button" className="facal-refresh-btn" onClick={loadMonth} disabled={loadingMonth || !facultyId}>
          <FaSyncAlt className={loadingMonth ? "facal-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && <div className="facal-message facal-message-error">{error}</div>}

      <div className="facal-controls">
        <label className="facal-field">
          <span>TIMETABLE CLASS / SUBJECT</span>
          <select
            value={selectedAssignmentId}
            onChange={(e) => {
              setSelectedAssignmentId(e.target.value);
              setSelectedDate("");
            }}
            disabled={loadingMonth || assignments.length === 0}
          >
            {loadingMonth && <option value="">Loading timetable...</option>}
            {!loadingMonth && assignments.length === 0 && <option value="">No mapped timetable assignments</option>}
            {!loadingMonth && assignments.map((a) => (
              <option key={a._id} value={a._id}>
                {a.subject} — {a.classLabel}{a.section ? ` — Sec ${a.section}` : ""}
              </option>
            ))}
          </select>
        </label>

        <div className="facal-context">
          <span className="facal-context-label">SELECTED CONTEXT</span>
          <strong>{selectedAssignmentLabel}</strong>
          <small>
            {selectedAssignment
              ? `Faculty: ${user?.name || "You"} (${facultyId})`
              : "Map your faculty initials in Admin to view calendar status."}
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
                : `No scheduled class or future date ${cell.dateStr}`;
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
                disabled={!selectedAssignment || cell.status === "future"}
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
          <span className="facal-legend-item"><i className="facal-dot facal-dot-future" /><FaMinusCircle /> Future / no class</span>
        </div>
        <p className="facal-note">
          <FaInfoCircle />
          Status follows the mapped timetable day order and saved attendance records for your faculty account. Older records without class/section/semester metadata are matched by faculty, subject and period.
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

        {selectedDate && dayDetails && (
          <>
            <div className="facal-summary-grid">
              <div className="facal-summary-card"><span>Total marked</span><strong>{dayDetails.summary?.totalMarked ?? 0}</strong></div>
              <div className="facal-summary-card present"><span>Present</span><strong>{dayDetails.summary?.present ?? 0}</strong></div>
              <div className="facal-summary-card absent"><span>Absent</span><strong>{dayDetails.summary?.absent ?? 0}</strong></div>
              <div className="facal-summary-card"><span>Periods</span><strong>{(dayDetails.summary?.periods || []).join(", ") || "-"}</strong></div>
            </div>

            <div className="facal-detail-meta">
              <span><strong>Subject:</strong> {dayDetails.assignment?.subject || "-"}</span>
              <span><strong>Class:</strong> {dayDetails.assignment?.classLabel || "-"}</span>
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
