// src/components/Timetable.jsx
import { useEffect, useState } from "react";
import API from "../api";
import DayOrderBadge from "./timetable/DayOrderBadge";
import TimetableGrid from "./timetable/TimetableGrid";
import "./Timetable.css";
import "./timetable/timetable-shared.css";

const Timetable = () => {
  const [config, setConfig] = useState(null);
  const [entries, setEntries] = useState([]);
  const [resolution, setResolution] = useState(null);
  const [warning, setWarning] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const today = new Date().toISOString().slice(0, 10);

    Promise.all([
      API.get("/timetable/config").catch(() => ({ data: {} })),
      API.get("/timetable/entries", { params: { date: today } }).catch((err) => ({
        data: { entries: [], warning: err.response?.data?.message || "Unable to load timetable." },
      })),
    ]).then(([cfgRes, entRes]) => {
      if (!active) return;
      setConfig(cfgRes.data.config || null);
      setEntries(entRes.data.entries || []);
      setResolution(entRes.data.resolution || null);
      setWarning(entRes.data.warning || "");
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="timetable-card">
      <div className="timetable-header">
        <h2>Class Timetable</h2>
        <DayOrderBadge resolution={resolution} />
      </div>

      {warning && <div className="tt-alert">{warning}</div>}

      {loading ? (
        <p style={{ padding: "16px" }}>Loading timetable…</p>
      ) : (
        <TimetableGrid
          entries={entries}
          config={config}
          showFaculty
          emptyMessage={resolution?.state === "HOLIDAY" ? "Holiday — no classes." : "No classes assigned for today."}
        />
      )}
    </div>
  );
};

export default Timetable;
