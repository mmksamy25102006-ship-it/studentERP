// src/pages/hod/HodTimetable.jsx
import { useEffect, useState } from "react";
import { FaCalendarAlt } from "react-icons/fa";
import API from "../../api";
import { useAuth } from "../../context/AuthContext";
import TimetableGrid from "../../components/timetable/TimetableGrid";
import DayOrderCalendarManager from "../../components/timetable/DayOrderCalendarManager";
import "../../components/timetable/timetable-shared.css";

const HodTimetable = () => {
  const { user } = useAuth();
  const [config, setConfig] = useState(null);
  const [entries, setEntries] = useState([]);
  const [tab, setTab] = useState("timetable");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      API.get("/timetable/config"),
      API.get("/timetable/entries"),
    ])
      .then(([cfgRes, entRes]) => {
        if (!active) return;
        setConfig(cfgRes.data.config || null);
        setEntries(entRes.data.entries || []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Failed to load department timetable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="tt-page">
      <div className="tt-page-header">
        <div>
          <h1><FaCalendarAlt /> Department Timetable</h1>
          <p>Read-only official timetable • Department-scoped Day Order calendar</p>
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
        loading ? (
          <div className="tt-panel">Loading department timetable…</div>
        ) : (
          <TimetableGrid
            entries={entries}
            config={config}
            title="Department Timetable"
            subtitle="Official entries are managed by Admin only"
          />
        )
      )}

      {tab === "calendar" && (
        <DayOrderCalendarManager
          scopeType="DEPARTMENT"
          department={user?.department || ""}
        />
      )}
    </div>
  );
};

export default HodTimetable;
