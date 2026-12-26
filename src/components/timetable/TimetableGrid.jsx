// src/components/timetable/TimetableGrid.jsx
import { FaClock, FaCoffee } from "react-icons/fa";
import "./timetable-shared.css";

const DAY_ORDER_LABELS = {
  1: "Day Order 1",
  2: "Day Order 2",
  3: "Day Order 3",
  4: "Day Order 4",
  5: "Day Order 5",
  6: "Day Order 6",
};

const formatTime = (v) => (v ? String(v).replace(/^(\d{2}):(\d{2})$/, "$1:$2") : "");

const getPeriodColumns = (config) => {
  const periods = config?.periods?.length
    ? [...config.periods].sort((a, b) => Number(a.period) - Number(b.period))
    : [
        { period: 1, start: "08:30", end: "09:21" },
        { period: 2, start: "09:21", end: "10:12" },
        { period: 3, start: "10:27", end: "11:18" },
        { period: 4, start: "11:18", end: "12:09" },
        { period: 5, start: "12:09", end: "13:00" },
      ];
  const breakInfo = config?.break || {
    label: "Break",
    start: "10:12",
    end: "10:27",
    afterPeriod: 2,
  };
  const after = Number(breakInfo.afterPeriod ?? 2);
  const cols = [];
  periods.forEach((p) => {
    cols.push({
      key: `P${p.period}`,
      period: Number(p.period),
      label: p.label || `P${p.period}`,
      time: `${formatTime(p.start)} – ${formatTime(p.end)}`,
      kind: "period",
    });
    if (Number(p.period) === after) {
      cols.push({
        key: "BREAK",
        period: null,
        label: breakInfo.label || "Break",
        time: `${formatTime(breakInfo.start)} – ${formatTime(breakInfo.end)}`,
        kind: "break",
      });
    }
  });
  return cols;
};

const TimetableGrid = ({
  entries = [],
  config,
  title = "Timetable",
  subtitle = "",
  showFaculty = true,
  editable = false,
  onCellClick,
  emptyMessage = "No timetable entries found.",
}) => {
  const columns = getPeriodColumns(config);
  const periodNumbers = columns.filter((c) => c.kind === "period").map((c) => c.period);
  const dayOrders = entries.length
    ? [...new Set(entries.map((e) => Number(e.dayOrder)).filter((d) => d >= 1 && d <= 6))].sort((a, b) => a - b)
    : [1, 2, 3, 4, 5, 6];
  const byDay = {};
  dayOrders.forEach((d) => {
    byDay[d] = {};
  });

  entries.forEach((e) => {
    const d = Number(e.dayOrder);
    const p = Number(e.period);
    if (!byDay[d]) byDay[d] = {};
    byDay[d][p] = e;
  });

  const hasEntries = entries.length > 0;

  return (
    <div className="tt-grid-card">
      {(title || subtitle) && (
        <div className="tt-grid-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <div className="tt-grid-meta">
            <span>
              <FaClock /> {config?.workingHours?.start || "08:30"} – {config?.workingHours?.end || "13:00"}
            </span>
          </div>
        </div>
      )}

      <div className="tt-grid-scroll">
        <table className="tt-grid-table">
          <thead>
            <tr>
              <th className="tt-day-col">Day Order</th>
              {columns.map((c) => (
                <th key={c.key} className={c.kind === "break" ? "tt-break-head" : ""}>
                  <span className="tt-col-label">{c.label}</span>
                  <span className="tt-col-time">{c.time}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dayOrders.map((dayOrder) => {
              let skipUntil = 0;
              return (
                <tr key={dayOrder}>
                  <td className="tt-day-cell">{DAY_ORDER_LABELS[dayOrder] || `Day Order ${dayOrder}`}</td>
                  {columns.map((c) => {
                    if (c.kind === "break") {
                      return (
                        <td key={c.key} className="tt-break-cell">
                          <FaCoffee /> {c.label}
                        </td>
                      );
                    }
                    const p = c.period;
                    if (p <= skipUntil) return null;

                    const entry = byDay[dayOrder]?.[p];
                    const spanLength = entry && Number(entry.spanLength) > 1 ? Number(entry.spanLength) : 1;
                    const spanStart = entry && entry.spanStartPeriod ? Number(entry.spanStartPeriod) : p;
                    if (spanLength > 1) skipUntil = Math.min(spanStart + spanLength - 1, 5);

                    const isFree = !entry || entry.sessionType === "FREE";
                    const typeClass = entry ? `tt-${String(entry.sessionType || "THEORY").toLowerCase()}` : "tt-empty";
                    const faculty = entry?.facultyInitials?.length
                      ? entry.facultyInitials.join(" / ")
                      : "";

                    return (
                      <td
                        key={c.key}
                        colSpan={spanLength > 1 ? spanLength : 1}
                        className={`tt-cell ${typeClass} ${editable ? "tt-editable" : ""}`}
                        onClick={
                          editable
                            ? () =>
                                onCellClick?.({
                                  entry: entry || null,
                                  dayOrder,
                                  period: p,
                                })
                            : undefined
                        }
                        title={editable ? "Click to edit this slot" : undefined}
                      >
                        {isFree ? (
                          <span className="tt-free">—</span>
                        ) : (
                          <>
                            <div className="tt-subject">{entry.subjectName || entry.subjectRaw}</div>
                            <div className="tt-details">
                              {showFaculty && faculty && <span className="tt-faculty">{faculty}</span>}
                              {entry.labNo && <span className="tt-lab">{entry.labNo}</span>}
                              {spanLength > 1 && <span className="tt-span">{spanLength} periods</span>}
                            </div>
                          </>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {!hasEntries && (
              <tr>
                <td colSpan={columns.length + 1} className="tt-empty-row">
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TimetableGrid;
