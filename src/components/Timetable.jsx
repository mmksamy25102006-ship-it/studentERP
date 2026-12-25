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
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const today = new Date().toISOString().slice(0, 10);

    Promise.all([
      API.get("/timetable/config").catch(() => ({ data: {} })),
      API.get("/timetable/entries", { params: { date: today } }).catch((err) => ({
        data: { entries: [], warning: err.response?.data?.message || "Unable to load timetable." },
      })),
    ]).then(async ([cfgRes, entRes]) => {
      if (!active) return;
      setConfig(cfgRes.data.config || null);
      const dayEntries = entRes.data.entries || [];
      const dayResolution = entRes.data.resolution || null;
      const dayWarning = entRes.data.warning || "";
      if (!dayEntries.length && !dayWarning && dayResolution?.state !== "HOLIDAY") {
        try {
          const allRes = await API.get("/timetable/entries");
          if (!active) return;
          setEntries(allRes.data.entries || []);
          setNote("No day order assigned for today — showing all day orders.");
        } catch {
          setEntries([]);
        }
      } else {
        setEntries(dayEntries);
      }
      setResolution(dayResolution);
      setWarning(dayWarning);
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
      {note && <div className="tt-alert">{note}</div>}

      {loading ? (
        <p style={{ padding: "16px" }}>Loading timetable…</p>
      ) : (
        <TimetableGrid
          entries={entries}
          config={config}
          title={note ? "All Day Orders" : undefined}
          showFaculty
          emptyMessage={resolution?.state === "HOLIDAY" ? "Holiday — no classes." : "No timetable entries found."}
        />
      )}
    </div>
  );
};

export default Timetable;
