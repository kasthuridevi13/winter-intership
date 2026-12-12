export default function StatCard({ title, value, icon, color }) {
  return (
    <div className="stat-card">
      <div>
        <p className="muted">{title}</p>
        <h2>{value ?? 0}</h2>
      </div>
      <div className={`stat-icon ${color || ""}`}>{icon}</div>
    </div>
  );
}