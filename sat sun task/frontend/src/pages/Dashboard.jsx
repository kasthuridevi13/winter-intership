import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import StatCard from "../components/StatCard";
import TaskCard from "../components/TaskCard";

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({});
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [statsRes, tasksRes] = await Promise.all([
          api.get("/tasks/stats"),
          api.get("/tasks")
        ]);

        setStats(statsRes.data.stats || statsRes.data);
        const taskData = tasksRes.data.tasks || tasksRes.data;
        setTasks(Array.isArray(taskData) ? taskData.slice(0, 5) : []);
      } catch (err) {
        console.error("Dashboard loading failed:", err);
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  if (loading) return <div className="page-center">Loading dashboard...</div>;

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">Welcome back, {user?.name}</p>
        </div>
        <span className="role-tag">{user?.role}</span>
      </div>

      <div className="stats-grid">
        <StatCard title="Total Tasks" value={stats.total ?? stats.totalTasks} icon="▦" />
        <StatCard title="Pending" value={stats.pending ?? stats.pendingTasks} icon="◷" color="orange" />
        <StatCard title="In Progress" value={stats.inProgress ?? stats.inProgressTasks} icon="↻" color="blue" />
        <StatCard title="Completed" value={stats.completed ?? stats.completedTasks} icon="✓" color="green" />
      </div>

      <div className="section-heading">
        <div>
          <h2>Recent Tasks</h2>
          <p className="muted">Your latest workspace activity</p>
        </div>
      </div>

      {tasks.length ? (
        <div className="task-grid">
          {tasks.map((task) => <TaskCard key={task._id} task={task} />)}
        </div>
      ) : (
        <div className="empty-state">No tasks available yet.</div>
      )}
    </div>
  );
}