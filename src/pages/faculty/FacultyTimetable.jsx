// src/pages/faculty/FacultyTimetable.jsx
import { useEffect, useState } from "react";
import { FaCalendarAlt } from "react-icons/fa";
import API from "../../api";
import TimetableGrid from "../../components/timetable/TimetableGrid";
import "./FacultyTimetable.css";
import "../../components/timetable/timetable-shared.css";

const FacultyTimetable = () => {
  const [config, setConfig] = useState(null);
  const [data, setData] = useState({ entries: [], mapped: false, warning: "", mapping: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      API.get("/timetable/config").catch(() => ({ data: {} })),
      API.get("/timetable/faculty/me"),
    ])
      .then(([cfgRes, meRes]) => {
        if (!active) return;
        setConfig(cfgRes.data.config || null);
        setData(meRes.data || {});
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Failed to load faculty timetable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="faculty-timetable-page tt-page">
      <div className="faculty-timetable-header tt-page-header">
        <div className="timetable-heading">
          <div className="timetable-icon"><FaCalendarAlt /></div>
          <div>
            <span className="timetable-label">FACULTY SCHEDULE</span>
            <h1>My Teaching Timetable</h1>
            <p>
              {data.mapping
                ? `Mapped initials: ${data.mapping.initials} (${data.mapping.facultyName || "Faculty"})`
                : "Official 5-period college schedule."}
            </p>
          </div>
        </div>
      </div>

      {error && <div className="tt-alert tt-alert-error">{error}</div>}
      {data.warning && <div className="tt-alert">{data.warning}</div>}

      {loading ? (
        <div className="tt-panel">Loading timetable…</div>
      ) : (
        <TimetableGrid
          entries={data.entries || []}
          config={config}
          title="Mapped Assignments"
          subtitle="All 6 day orders"
          showFaculty
          emptyMessage={
            data.mapped
              ? "No mapped teaching assignments found."
              : "Your faculty initials are not mapped yet. Contact Admin."
          }
        />
      )}
    </div>
  );
};

export default FacultyTimetable;
