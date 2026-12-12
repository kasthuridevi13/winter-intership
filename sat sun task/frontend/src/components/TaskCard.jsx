import { Link } from "react-router-dom";

export default function TaskCard({ task }) {
  return (
    <Link to={`/tasks/${task._id}`} className="task-card">
      <div className="task-card-top">
        <span className={`status status-${task.status?.toLowerCase().replaceAll(" ", "-")}`}>
          {task.status}
        </span>
        <span className={`priority priority-${task.priority?.toLowerCase()}`}>
          {task.priority}
        </span>
      </div>

      <h3>{task.title}</h3>
      <p className="muted task-description">
        {task.description || "No description provided"}
      </p>

      <div className="task-card-bottom">
        <span>Due: {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "Not set"}</span>
        <span>{task.assignedTo?.name || "Unassigned"}</span>
      </div>
    </Link>
  );
}