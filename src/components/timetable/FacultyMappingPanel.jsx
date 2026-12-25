// src/components/timetable/FacultyMappingPanel.jsx
import { useCallback, useEffect, useState } from "react";
import API from "../../api";
import "./timetable-shared.css";

const FacultyMappingPanel = () => {
  const [mappings, setMappings] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    initials: "",
    facultyId: "",
    status: "MAPPED",
    note: "",
  });

  const load = useCallback(async () => {
    setError("");
    try {
      const { data } = await API.get("/timetable/faculty-mapping");
      setMappings(data.mappings || []);
      setFaculty(data.faculty || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load faculty mappings.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await API.post("/timetable/faculty-mapping", form);
      setMessage("Faculty mapping saved.");
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save faculty mapping.");
    }
  };

  return (
    <div className="tt-panel">
      <h3>Faculty Initials Mapping</h3>
      {error && <div className="tt-alert tt-alert-error">{error}</div>}
      {message && <div className="tt-alert">{message}</div>}

      <form className="tt-form-grid" onSubmit={save}>
        <label className="tt-field">
          Initials
          <input
            value={form.initials}
            onChange={(e) => setForm({ ...form, initials: e.target.value.toUpperCase() })}
            placeholder="e.g. SJS"
            required
          />
        </label>
        <label className="tt-field">
          Faculty User
          <select
            value={form.facultyId}
            onChange={(e) => setForm({ ...form, facultyId: e.target.value })}
          >
            <option value="">— Unmapped / Deactivate —</option>
            {faculty.map((f) => (
              <option key={f._id} value={f._id}>
                {f.name} ({f.facultyId || "no id"}){f.department ? ` - ${f.department}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="tt-field">
          Status
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="MAPPED">Mapped</option>
            <option value="UNMAPPED">Unmapped</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </label>
        <label className="tt-field">
          Note
          <input
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="Optional"
          />
        </label>
        <div style={{ alignSelf: "end" }}>
          <button type="submit" className="tt-btn">Save Mapping</button>
        </div>
      </form>

      <table className="tt-table">
        <thead>
          <tr>
            <th>Initials</th>
            <th>Faculty</th>
            <th>Department</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {mappings.length === 0 && (
            <tr><td colSpan="4">No faculty initials extracted yet.</td></tr>
          )}
          {mappings.map((m) => (
            <tr key={m._id}>
              <td><strong>{m.initials}</strong></td>
              <td>{m.facultyName || "—"}</td>
              <td>{m.department || "—"}</td>
              <td>{m.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default FacultyMappingPanel;
