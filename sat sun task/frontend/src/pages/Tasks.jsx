import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import TaskCard from "../components/TaskCard";
import TaskForm from "../components/TaskForm";
import Modal from "../components/Modal";

export default function Tasks() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadTasks = async () => {
    try {
      const { data } = await api.get("/tasks");
      setTasks(data.tasks || data);
    } catch (err) {
      console.error("Unable to load tasks:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const filteredTasks = (Array.isArray(tasks) ? tasks : []).filter((task) => {
    const matchesSearch = task.title?.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = status === "All" || task.status === status;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <h1>Tasks</h1>
          <p className="muted">Manage and track workspace tasks</p>
        </div>

        {user?.role === "Admin" && (
          <button className="primary-button" onClick={() => setShowForm(true)}>
            + Create Task
          </button>
        )}
      </div>

      <div className="toolbar">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tasks..."
        />

        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option>All</option>
          <option>Pending</option>
          <option>In Progress</option>
          <option>Completed</option>
        </select>
      </div>

      {loading ? (
        <div className="page-center">Loading tasks...</div>
      ) : filteredTasks.length ? (
        <div className="task-grid">
          {filteredTasks.map((task) => (
            <TaskCard key={task._id} task={task} />
          ))}
        </div>
      ) : (
        <div className="empty-state">No matching tasks found.</div>
      )}

      {showForm && (
        <Modal title="Create new task" onClose={() => setShowForm(false)}>
          <TaskForm
            onCancel={() => setShowForm(false)}
            onSuccess={() => {
              setShowForm(false);
              loadTasks();
            }}
          />
        </Modal>
      )}
    </div>
  );
}