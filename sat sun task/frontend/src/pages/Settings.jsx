import { useTheme } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <h1>Settings</h1>
          <p className="muted">Manage your workspace preferences</p>
        </div>
      </div>

      <div className="settings-card">
        <h3>Appearance</h3>
        <p className="muted">Choose how PulseWorks AI looks on your device.</p>

        <div className="setting-row">
          <div>
            <strong>Theme</strong>
            <p className="muted">Current theme: {theme}</p>
          </div>

          <select value={theme} onChange={(e) => setTheme(e.target.value)}>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </div>
      </div>

      <div className="settings-card">
        <h3>Account</h3>
        <div className="setting-row">
          <span>Name</span>
          <strong>{user?.name}</strong>
        </div>
        <div className="setting-row">
          <span>Email</span>
          <strong>{user?.email}</strong>
        </div>
        <div className="setting-row">
          <span>Role</span>
          <strong>{user?.role}</strong>
        </div>
      </div>
    </div>
  );
}