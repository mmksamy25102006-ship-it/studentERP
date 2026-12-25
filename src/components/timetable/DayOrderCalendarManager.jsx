// src/components/timetable/DayOrderCalendarManager.jsx
import { useCallback, useEffect, useState } from "react";
import API from "../../api";
import "./timetable-shared.css";

const DayOrderCalendarManager = ({ scopeType = "DEPARTMENT", department = "" }) => {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    scopeType,
    department,
    state: "DAY_ORDER",
    dayOrder: 1,
    note: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await API.get("/day-order", {
        params: department ? { department } : {},
      });
      setEntries(data.entries || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load day order calendar.");
    } finally {
      setLoading(false);
    }
  }, [department]);

  useEffect(() => {
    load();
    setForm((prev) => ({ ...prev, scopeType, department }));
  }, [load, scopeType, department]);

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      const payload = {
        date: form.date,
        scopeType: form.scopeType,
        department: form.scopeType === "DEPARTMENT" ? form.department : null,
        state: form.state,
        dayOrder: form.state === "DAY_ORDER" ? Number(form.dayOrder) : null,
        note: form.note,
      };
      await API.post("/day-order", payload);
      setMessage("Day order assignment saved.");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save day order assignment.");
    }
  };

  const remove = async (id) => {
    setError("");
    setMessage("");
    try {
      await API.delete(`/day-order/${id}`);
      setMessage("Assignment removed.");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to remove assignment.");
    }
  };

  return (
    <div className="tt-panel">
      <h3>Day Order Calendar</h3>
      {error && <div className="tt-alert tt-alert-error">{error}</div>}
      {message && <div className="tt-alert">{message}</div>}

      <form className="tt-form-grid" onSubmit={save}>
        <label className="tt-field">
          Date
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            required
          />
        </label>
        <label className="tt-field">
          Scope
          <select
            value={form.scopeType}
            onChange={(e) => setForm({ ...form, scopeType: e.target.value })}
            disabled={scopeType === "DEPARTMENT"}
          >
            <option value="COLLEGE">College-wide</option>
            <option value="DEPARTMENT">Department</option>
          </select>
        </label>
        {form.scopeType === "DEPARTMENT" && (
          <label className="tt-field">
            Department
            <input
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              placeholder="CS"
              required
              disabled={Boolean(department)}
            />
          </label>
        )}
        <label className="tt-field">
          State
          <select
            value={form.state}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
          >
            <option value="DAY_ORDER">Day Order</option>
            <option value="HOLIDAY">Holiday</option>
            <option value="UNASSIGNED">Unassigned</option>
          </select>
        </label>
        {form.state === "DAY_ORDER" && (
          <label className="tt-field">
            Day Order
            <select
              value={form.dayOrder}
              onChange={(e) => setForm({ ...form, dayOrder: Number(e.target.value) })}
            >
              {[1, 2, 3, 4, 5, 6].map((d) => (
                <option key={d} value={d}>Day Order {d}</option>
              ))}
            </select>
          </label>
        )}
        <label className="tt-field">
          Note
          <input
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="Optional"
          />
        </label>
        <div style={{ alignSelf: "end" }}>
          <button type="submit" className="tt-btn">Save Assignment</button>
        </div>
      </form>

      {loading ? (
        <p>Loading calendar…</p>
      ) : (
        <table className="tt-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Scope</th>
              <th>Assignment</th>
              <th>Note</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr><td colSpan="5">No day order assignments yet.</td></tr>
            )}
            {entries.map((e) => (
              <tr key={e._id}>
                <td>{e.date}</td>
                <td>{e.scopeType === "COLLEGE" ? "College-wide" : `Dept: ${e.department}`}</td>
                <td>
                  {e.state === "HOLIDAY"
                    ? "Holiday"
                    : e.state === "UNASSIGNED"
                      ? "Unassigned"
                      : `Day Order ${e.dayOrder}`}
                </td>
                <td>{e.note || "—"}</td>
                <td>
                  <button type="button" className="tt-btn tt-btn-danger" onClick={() => remove(e._id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default DayOrderCalendarManager;
