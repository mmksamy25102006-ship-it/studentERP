// src/pages/TimetablePage.jsx
import { useEffect, useState } from "react";
import { FaCalendarAlt } from "react-icons/fa";
import API from "../api";
import DayOrderBadge from "../components/timetable/DayOrderBadge";
import TimetableGrid from "../components/timetable/TimetableGrid";
import "./TimetablePage.css";
import "../components/timetable/timetable-shared.css";

const TimetablePage = () => {
  const [config, setConfig] = useState(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [viewMode, setViewMode] = useState("date");
  const [data, setData] = useState({ entries: [], resolution: null, warning: "", classLabel: "" });
  const [allEntries, setAllEntries] = useState([]);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    API.get("/timetable/config").then(({ data }) => setConfig(data.config || null)).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setNote("");
    API.get("/timetable/entries", { params: viewMode === "date" ? { date } : {} })
      .then(async ({ data }) => {
        if (!active) return;
        if (viewMode === "date") {
          let entries = data.entries || [];
          let nextNote = "";
          if (!entries.length && !data.warning && data.resolution?.state !== "HOLIDAY") {
            try {
              const allRes = await API.get("/timetable/entries");
              if (!active) return;
              entries = allRes.data.entries || [];
              if (entries.length) {
                nextNote = "No day order assigned for this date — showing all day orders.";
              }
            } catch {
              entries = [];
            }
          }
          setNote(nextNote);
          setData({
            entries,
            resolution: data.resolution || null,
            warning: data.warning || "",
            classLabel: data.classLabel || "",
          });
        } else {
          setAllEntries(data.entries || []);
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Failed to load timetable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [date, viewMode]);

  return (
    <div className="timetable-page">
      <div className="page-header">
        <h1><FaCalendarAlt /> Class Timetable</h1>
        <p>{data.classLabel ? `${data.classLabel} — ` : ""}5-period schedule (08:30 – 13:00)</p>
      </div>

      <div className="tt-controls">
        {viewMode === "date" && (
          <label className="tt-field">
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        )}
        <div className="tt-tabs">
          <button
            type="button"
            className={`tt-tab ${viewMode === "date" ? "active" : ""}`}
            onClick={() => setViewMode("date")}
          >
            By Date
          </button>
          <button
            type="button"
            className={`tt-tab ${viewMode === "all" ? "active" : ""}`}
            onClick={() => setViewMode("all")}
          >
            All Day Orders
          </button>
        </div>
        {viewMode === "date" && <DayOrderBadge resolution={data.resolution} />}
      </div>

      {error && <div className="tt-alert tt-alert-error">{error}</div>}
      {data.warning && <div className="tt-alert">{data.warning}</div>}
      {note && <div className="tt-alert">{note}</div>}

      {loading ? (
        <div className="timetable-card">Loading timetable…</div>
      ) : viewMode === "date" ? (
        <TimetableGrid
          entries={data.entries}
          config={config}
          title={note ? "All Day Orders" : "Daily Schedule"}
          subtitle={data.resolution?.state === "HOLIDAY" ? "Holiday" : ""}
          emptyMessage={
            data.resolution?.state === "HOLIDAY"
              ? "Holiday — no classes."
              : "No classes assigned for this date."
          }
        />
      ) : (
        <TimetableGrid
          entries={allEntries}
          config={config}
          title="All Day Orders"
          subtitle="Official CS Odd Semester 2026-2027 timetable"
          emptyMessage="No timetable entries found."
        />
      )}
    </div>
  );
};

export default TimetablePage;
