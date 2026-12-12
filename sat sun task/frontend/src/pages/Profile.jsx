import { useEffect, useState } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function Profile() {
  const { user, setUser } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(user?.name || "");
    setEmail(user?.email || "");
  }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    setSaving(true);

    try {
      const { data } = await api.patch("/users/profile/update", {
        name,
        email
      });

      setUser(data.user || { ...user, name, email });
      setMessage("Profile updated successfully");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <h1>My Profile</h1>
          <p className="muted">View and update your account details</p>
        </div>
      </div>

      <div className="profile-card">
        <div className="profile-avatar">
          {user?.name?.charAt(0).toUpperCase()}
        </div>

        <h2>{user?.name}</h2>
        <p className="muted">{user?.role}</p>

        <form className="form-stack profile-form" onSubmit={submit}>
          {message && <p className="success-text">{message}</p>}
          {error && <p className="error-text">{error}</p>}

          <label>Full name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required />

          <label>Email address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label>Role</label>
          <input value={user?.role || ""} disabled />

          <button className="primary-button" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </button>
        </form>
      </div>
    </div>
  );
}