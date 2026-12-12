import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import TaskForm from "../components/TaskForm";
import Modal from "../components/Modal";

export default function TaskDetails() {
  const { id } = useParams();
  const { user } = useAuth();

  const [task, setTask] = useState(null);
  const [error, setError] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [summary, setSummary] = useState("");
  const [loadingSummary, setLoadingSummary] = useState(false);

  const loadTask = async () => {
    try {
      const { data } = await api.get(`/tasks/${id}`);
      setTask(data.task || data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load task");
    }
  };

  useEffect(() => {
    loadTask();
  }, [id]);

  const updateStatus = async (e) => {
    try {
      await api.put(`/tasks/${id}`, { status: e.target.value });
      loadTask();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update status");
    }
  };

  const deleteTask = async () => {
    if (!window.confirm("Are you sure you want to delete this task?")) return;

    try {
      await api.delete(`/tasks/${id}`);
      window.location.href = "/tasks";
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete task");
    }
  };

  const generateSummary = async () => {
    setLoadingSummary(true);
    setSummary("");

    try {
      const { data } = await api.post(`/ai/summarize/${id}`);
      setSummary(data.summary || data.message || "No summary returned.");
    } catch (err) {
      setSummary(err.response?.data?.message || "Unable to generate summary");
    } finally {
      setLoadingSummary(false);
    }
  };

  if (error && !task) return <div className="error-text">{error}</div>;
  if (!task) return <div className="page-center">Loading task...</div>;

  const isAdmin = user?.role === "Admin";

  return (
    <div className="page-content">
      <Link to="/tasks" className="back-link">← Back to tasks</Link>

      <div className="page-heading">
        <div>
          <h1>{task.title}</h1>
          <p className="muted">Task details and progress</p>
        </div>

        <div className="button-row">
          {isAdmin && (
            <>
              <button className="secondary-button" onClick={() => setShowEdit(true)}>
                Edit
              </button>
              <button className="danger-button" onClick={deleteTask}>
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}

      <div className="details-card">
        <div className="task-card-top">
          <span className="status">{task.status}</span>
          <span className="priority">{task.priority} Priority</span>
        </div>

        <h3>Description</h3>
        <p>{task.description || "No description provided."}</p>

        <div className="details-grid">
          <div>
            <small>Assigned to</small>
            <strong>{task.assignedTo?.name || "Unassigned"}</strong>
          </div>
          <div>
            <small>Created by</small>
            <strong>{task.createdBy?.name || "Unknown"}</strong>
          </div>
          <div>
            <small>Due date</small>
            <strong>{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "Not set"}</strong>
          </div>
          <div>
            <small>Created</small>
            <strong>{new Date(task.createdAt).toLocaleDateString()}</strong>
          </div>
        </div>

        <label>Update task status</label>
        <select value={task.status} onChange={updateStatus}>
          <option>Pending</option>
          <option>In Progress</option>
          <option>Completed</option>
        </select>

        {task.attachment?.url && (
          <p className="attachment-link">
            Attachment: <a href={task.attachment.url} target="_blank" rel="noreferrer">Open file</a>
          </p>
        )}

        <div className="ai-summary">
          <div className="section-heading">
            <h3>AI Task Summary</h3>
            <button className="primary-button" onClick={generateSummary} disabled={loadingSummary}>
              {loadingSummary ? "Generating..." : "Generate Summary"}
            </button>
          </div>
          {summary && <p className="summary-result">{summary}</p>}
        </div>
      </div>

      {showEdit && (
        <Modal title="Edit task" onClose={() => setShowEdit(false)}>
          <TaskForm
            task={task}
            onCancel={() => setShowEdit(false)}
            onSuccess={() => {
              setShowEdit(false);
              loadTask();
            }}
          />
        </Modal>
      )}
    </div>
  );
}