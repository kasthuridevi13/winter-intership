import { useEffect, useState } from "react";
import api from "../services/api";

export default function TaskForm({ task, onSuccess, onCancel }) {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({
    title: "",
    description: "",
    priority: "Medium",
    status: "Pending",
    dueDate: "",
    assignedTo: ""
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (task) {
      setForm({
        title: task.title || "",
        description: task.description || "",
        priority: task.priority || "Medium",
        status: task.status || "Pending",
        dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
        assignedTo: task.assignedTo?._id || task.assignedTo || ""
      });
    }

    api.get("/users")
      .then(({ data }) => setUsers(data.users || data))
      .catch(() => setUsers([]));
  }, [task]);

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      if (task) {
        await api.put(`/tasks/${task._id}`, form);
      } else {
        await api.post("/tasks", form);
      }
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save task");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="form-stack">
      {error && <p className="error-text">{error}</p>}

      <label>Task title</label>
      <input name="title" value={form.title} onChange={change} required />

      <label>Description</label>
      <textarea name="description" value={form.description} onChange={change} rows="4" />

      <div className="form-grid">
        <div>
          <label>Priority</label>
          <select name="priority" value={form.priority} onChange={change}>
            <option>Low</option>
            <option>Medium</option>
            <option>High</option>
          </select>
        </div>

        <div>
          <label>Status</label>
          <select name="status" value={form.status} onChange={change}>
            <option>Pending</option>
            <option>In Progress</option>
            <option>Completed</option>
          </select>
        </div>
      </div>

      <label>Due date</label>
      <input type="date" name="dueDate" value={form.dueDate} onChange={change} />

      <label>Assign to</label>
      <select name="assignedTo" value={form.assignedTo} onChange={change}>
        <option value="">Select member</option>
        {users.map((u) => (
          <option key={u._id} value={u._id}>{u.name} ({u.email})</option>
        ))}
      </select>

      <div className="form-actions">
        <button type="button" className="secondary-button" onClick={onCancel}>
          Cancel
        </button>
        <button className="primary-button" disabled={saving}>
          {saving ? "Saving..." : task ? "Update Task" : "Create Task"}
        </button>
      </div>
    </form>
  );
}