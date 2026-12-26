// src/pages/principal/PrincipalTimetable.jsx
import { useEffect, useState } from "react";
import { FaCalendarAlt } from "react-icons/fa";
import API from "../../api";
import TimetableGrid from "../../components/timetable/TimetableGrid";
import DayOrderCalendarManager from "../../components/timetable/DayOrderCalendarManager";
import "../../components/timetable/timetable-shared.css";

const PrincipalTimetable = () => {
  const [config, setConfig] = useState(null);
  const [entries, setEntries] = useState([]);
  const [classes, setClasses] = useState([]);
  const [classFilter, setClassFilter] = useState("");
  const [tab, setTab] = useState("timetable");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    API.get("/timetable/classes")
      .then(({ data }) => {
        const list = data.classes || [];
        setClasses(list);
        if (list.length && !classFilter) setClassFilter(list[0]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      API.get("/timetable/config"),
      API.get("/timetable/entries", { params: classFilter ? { classLabel: classFilter } : {} }),
    ])
      .then(([cfgRes, entRes]) => {
        if (!active) return;
        setConfig(cfgRes.data.config || null);
        setEntries(entRes.data.entries || []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Failed to load college timetable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [classFilter]);

  return (
    <div className="tt-page">
      <div className="tt-page-header">
        <div>
          <h1><FaCalendarAlt /> College Timetable</h1>
          <p>Full college-wide view • Day Order calendar management</p>
        </div>
      </div>

      <div className="tt-tabs">
        <button className={`tt-tab ${tab === "timetable" ? "active" : ""}`} onClick={() => setTab("timetable")}>
          View Timetable
        </button>
        <button className={`tt-tab ${tab === "calendar" ? "active" : ""}`} onClick={() => setTab("calendar")}>
          Day Order Calendar
        </button>
      </div>

      {error && <div className="tt-alert tt-alert-error">{error}</div>}

      {tab === "timetable" && (
        <>
          <div className="tt-controls">
            <label className="tt-field">
              Class
              <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                <option value="">All Classes</option>
                {classes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          {loading ? (
            <div className="tt-panel">Loading college timetable…</div>
          ) : (
            <TimetableGrid
              entries={entries}
              config={config}
              title="College Timetable"
              subtitle="Official entries and faculty mappings are managed by Admin only"
            />
          )}
        </>
      )}

      {tab === "calendar" && <DayOrderCalendarManager scopeType="COLLEGE" department="" />}
    </div>
  );
};

export default PrincipalTimetable;
