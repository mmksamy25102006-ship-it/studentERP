// src/pages/admin/AdminTimetable.jsx
import { useCallback, useEffect, useState } from "react";
import { FaCalendarAlt } from "react-icons/fa";
import API from "../../api";
import TimetableGrid from "../../components/timetable/TimetableGrid";
import DayOrderCalendarManager from "../../components/timetable/DayOrderCalendarManager";
import FacultyMappingPanel from "../../components/timetable/FacultyMappingPanel";
import "../../components/timetable/timetable-shared.css";

const emptyForm = () => ({
  classLabel: "",
  department: "CS",
  program: "",
  classYear: "",
  section: "",
  dayOrder: 1,
  period: 1,
  subjectName: "",
  subjectRaw: "",
  facultyInitials: "",
  sessionType: "THEORY",
  labNo: "",
  spanId: "",
  spanStartPeriod: "",
  spanLength: 1,
  isSpanContinuation: false,
});

const AdminTimetable = () => {
  const [tab, setTab] = useState("entries");
  const [config, setConfig] = useState(null);
  const [entries, setEntries] = useState([]);
  const [classes, setClasses] = useState([]);
  const [filters, setFilters] = useState({ classLabel: "", dayOrder: "" });
  const [editing, setEditing] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [configForm, setConfigForm] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const params = {};
      if (filters.classLabel) params.classLabel = filters.classLabel;
      if (filters.dayOrder) params.dayOrder = filters.dayOrder;
      const [cfgRes, entRes, clsRes] = await Promise.all([
        API.get("/timetable/config"),
        API.get("/timetable/entries", { params }),
        API.get("/timetable/classes"),
      ]);
      setConfig(cfgRes.data.config || null);
      setConfigForm(cfgRes.data.config || null);
      const classList = clsRes.data.classes || [];
      setEntries(entRes.data.entries || []);
      setClasses(classList);
      if (classList.length && !filters.classLabel) {
        setFilters((prev) => ({ ...prev, classLabel: classList[0] }));
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load timetable.");
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const openCell = ({ entry, dayOrder, period }) => {
    if (entry) {
      setEditing(entry._id);
      setModalOpen(true);
      setForm({
        classLabel: entry.classLabel || "",
        department: entry.department || "CS",
        program: entry.program || "",
        classYear: entry.classYear || "",
        section: entry.section || "",
        dayOrder: Number(entry.dayOrder),
        period: Number(entry.period),
        subjectName: entry.subjectName || "",
        subjectRaw: entry.subjectRaw || "",
        facultyInitials: (entry.facultyInitials || []).join(","),
        sessionType: entry.sessionType || "THEORY",
        labNo: entry.labNo || "",
        spanId: entry.spanId || "",
        spanStartPeriod: entry.spanStartPeriod || "",
        spanLength: Number(entry.spanLength) || 1,
        isSpanContinuation: Boolean(entry.isSpanContinuation),
      });
    } else {
      setEditing(null);
      setModalOpen(true);
      setForm({
        ...emptyForm(),
        classLabel: filters.classLabel || "",
        dayOrder: Number(filters.dayOrder) || dayOrder,
        period,
      });
    }
  };

  const saveEntry = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    const tokens = String(form.classLabel || "")
      .trim()
      .toUpperCase()
      .split(/\s+/)
      .filter(Boolean);
    const payload = {
      ...form,
      academicYear: form.academicYear || "2026-2027",
      semesterType: form.semesterType || "ODD",
      department: form.department || "CS",
      classYear: form.classYear || tokens[0] || "",
      program: form.program || tokens[1] || "",
      section: form.section || tokens.slice(2).join(" "),
      facultyInitials: form.facultyInitials
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
      spanStartPeriod: form.spanStartPeriod ? Number(form.spanStartPeriod) : null,
      spanLength: Number(form.spanLength) || 1,
    };
    try {
      if (editing) {
        await API.put(`/timetable/entries/${editing}`, payload);
      } else {
        try {
          await API.post("/timetable/entries", payload);
        } catch (postErr) {
          if (postErr.response?.status !== 409) throw postErr;
          const existing = await API.get("/timetable/entries", {
            params: {
              classLabel: payload.classLabel,
              dayOrder: payload.dayOrder,
              period: payload.period,
            },
          });
          const match = (existing.data.entries || []).find(
            (item) =>
              String(item.classLabel || "").toUpperCase() ===
                String(payload.classLabel || "").toUpperCase() &&
              Number(item.dayOrder) === Number(payload.dayOrder) &&
              Number(item.period) === Number(payload.period)
          );
          if (!match) throw postErr;
          await API.put(`/timetable/entries/${match._id}`, payload);
        }
      }
      setMessage("Timetable entry saved.");
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save timetable entry.");
    }
  };

  const deleteEntry = async () => {
    if (!editing) return;
    setError("");
    setMessage("");
    try {
      await API.delete(`/timetable/entries/${editing}`);
      setMessage("Timetable entry deleted.");
      setModalOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete timetable entry.");
    }
  };

  const saveConfig = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await API.put("/timetable/config", configForm);
      setMessage("Period timings updated for all views.");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update period timings.");
    }
  };

  return (
    <div className="tt-page">
      <div className="tt-page-header">
        <div>
          <h1><FaCalendarAlt /> Timetable Management</h1>
          <p>Official CS Odd Semester 2026-2027 schedule</p>
        </div>
      </div>

      <div className="tt-tabs">
        <button className={`tt-tab ${tab === "entries" ? "active" : ""}`} onClick={() => setTab("entries")}>
          Official Timetable
        </button>
        <button className={`tt-tab ${tab === "config" ? "active" : ""}`} onClick={() => setTab("config")}>
          Period Timings
        </button>
        <button className={`tt-tab ${tab === "mapping" ? "active" : ""}`} onClick={() => setTab("mapping")}>
          Faculty Mapping
        </button>
        <button className={`tt-tab ${tab === "calendar" ? "active" : ""}`} onClick={() => setTab("calendar")}>
          Day Order Calendar
        </button>
      </div>

      {error && <div className="tt-alert tt-alert-error">{error}</div>}
      {message && <div className="tt-alert">{message}</div>}

      {tab === "entries" && (
        <>
          <div className="tt-controls">
            <label className="tt-field">
              Class
              <select
                value={filters.classLabel}
                onChange={(e) => setFilters({ ...filters, classLabel: e.target.value })}
              >
                {classes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="tt-field">
              Day Order
              <select
                value={filters.dayOrder}
                onChange={(e) => setFilters({ ...filters, dayOrder: e.target.value })}
              >
                <option value="">All Day Orders</option>
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <option key={d} value={d}>Day Order {d}</option>
                ))}
              </select>
            </label>
          </div>

          <TimetableGrid
            entries={entries}
            config={config}
            title="Official Timetable"
            subtitle="Click any cell to create or edit an entry"
            editable
            onCellClick={openCell}
          />
        </>
      )}

      {tab === "config" && configForm && (
        <div className="tt-panel">
          <h3>Period Timings & Break</h3>
          <form onSubmit={saveConfig}>
            <div className="tt-form-grid">
              <label className="tt-field">
                Working Start
                <input
                  type="time"
                  value={configForm.workingHours?.start || "08:30"}
                  onChange={(e) =>
                    setConfigForm({
                      ...configForm,
                      workingHours: { ...configForm.workingHours, start: e.target.value },
                    })
                  }
                />
              </label>
              <label className="tt-field">
                Working End
                <input
                  type="time"
                  value={configForm.workingHours?.end || "13:00"}
                  onChange={(e) =>
                    setConfigForm({
                      ...configForm,
                      workingHours: { ...configForm.workingHours, end: e.target.value },
                    })
                  }
                />
              </label>
            </div>
            <table className="tt-table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Start</th>
                  <th>End</th>
                </tr>
              </thead>
              <tbody>
                {(configForm.periods || []).map((p, i) => (
                  <tr key={p.period}>
                    <td>P{p.period}</td>
                    <td>
                      <input
                        type="time"
                        value={p.start}
                        onChange={(e) => {
                          const periods = [...configForm.periods];
                          periods[i] = { ...p, start: e.target.value };
                          setConfigForm({ ...configForm, periods });
                        }}
                      />
                    </td>
                    <td>
                      <input
                        type="time"
                        value={p.end}
                        onChange={(e) => {
                          const periods = [...configForm.periods];
                          periods[i] = { ...p, end: e.target.value };
                          setConfigForm({ ...configForm, periods });
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="tt-form-grid" style={{ marginTop: 14 }}>
              <label className="tt-field">
                Break Start
                <input
                  type="time"
                  value={configForm.break?.start || "10:12"}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, break: { ...configForm.break, start: e.target.value } })
                  }
                />
              </label>
              <label className="tt-field">
                Break End
                <input
                  type="time"
                  value={configForm.break?.end || "10:27"}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, break: { ...configForm.break, end: e.target.value } })
                  }
                />
              </label>
              <label className="tt-field">
                Break After Period
                <input
                  type="number"
                  min="1"
                  max="4"
                  value={configForm.break?.afterPeriod ?? 2}
                  onChange={(e) =>
                    setConfigForm({ ...configForm, break: { ...configForm.break, afterPeriod: Number(e.target.value) } })
                  }
                />
              </label>
            </div>
            <button type="submit" className="tt-btn">Save Timings</button>
          </form>
        </div>
      )}

      {tab === "mapping" && <FacultyMappingPanel />}

      {tab === "calendar" && <DayOrderCalendarManager scopeType="COLLEGE" department="" />}

      {modalOpen && (
        <div className="tt-modal-backdrop">
          <div className="tt-modal">
            <h3>{editing ? "Edit Timetable Entry" : "Add Timetable Entry"}</h3>
            <form onSubmit={saveEntry}>
              <div className="tt-form-grid">
                <label className="tt-field">
                  Class Label
                  <input
                    list="tt-classes"
                    value={form.classLabel}
                    onChange={(e) => setForm({ ...form, classLabel: e.target.value })}
                    required
                  />
                  <datalist id="tt-classes">
                    {classes.map((c) => <option key={c} value={c} />)}
                  </datalist>
                </label>
                <label className="tt-field">
                  Day Order
                  <select value={form.dayOrder} onChange={(e) => setForm({ ...form, dayOrder: Number(e.target.value) })}>
                    {[1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </label>
                <label className="tt-field">
                  Period
                  <select value={form.period} onChange={(e) => setForm({ ...form, period: Number(e.target.value) })}>
                    {[1, 2, 3, 4, 5].map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
                <label className="tt-field">
                  Subject
                  <input
                    value={form.subjectName}
                    onChange={(e) => setForm({ ...form, subjectName: e.target.value, subjectRaw: e.target.value })}
                    required
                  />
                </label>
                <label className="tt-field">
                  Faculty Initials (comma separated)
                  <input
                    value={form.facultyInitials}
                    onChange={(e) => setForm({ ...form, facultyInitials: e.target.value })}
                    placeholder="SJS,PSJ"
                  />
                </label>
                <label className="tt-field">
                  Session Type
                  <select value={form.sessionType} onChange={(e) => setForm({ ...form, sessionType: e.target.value })}>
                    <option value="THEORY">Theory</option>
                    <option value="LAB">Lab</option>
                    <option value="PROJECT">Project</option>
                    <option value="FREE">Free</option>
                  </select>
                </label>
                <label className="tt-field">
                  Lab No
                  <input value={form.labNo} onChange={(e) => setForm({ ...form, labNo: e.target.value })} />
                </label>
                <label className="tt-field">
                  Span ID
                  <input value={form.spanId} onChange={(e) => setForm({ ...form, spanId: e.target.value })} />
                </label>
                <label className="tt-field">
                  Span Start Period
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={form.spanStartPeriod}
                    onChange={(e) => setForm({ ...form, spanStartPeriod: e.target.value })}
                  />
                </label>
                <label className="tt-field">
                  Span Length
                  <input
                    type="number"
                    min="1"
                    max="5"
                    value={form.spanLength}
                    onChange={(e) => setForm({ ...form, spanLength: Number(e.target.value) })}
                  />
                </label>
              </div>
              <div className="tt-modal-actions">
                {editing && (
                  <button type="button" className="tt-btn tt-btn-danger" onClick={deleteEntry}>Delete</button>
                )}
                <button type="button" className="tt-btn tt-btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="tt-btn">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminTimetable;
