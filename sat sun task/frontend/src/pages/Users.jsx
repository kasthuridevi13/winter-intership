import { useEffect, useState } from "react";
import api from "../services/api";

export default function Users() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadUsers = async () => {
    try {
      const { data } = await api.get("/users");
      setUsers(data.users || data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const updateRole = async (id, role) => {
    try {
      await api.patch(`/users/${id}/role`, { role });
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update role");
    }
  };

  const toggleStatus = async (user) => {
    try {
      await api.patch(`/users/${user._id}/status`, {
        isActive: !user.isActive
      });
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update user status");
    }
  };

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <h1>User Management</h1>
          <p className="muted">Manage workspace members and permissions</p>
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}

      {loading ? (
        <div className="page-center">Loading users...</div>
      ) : (
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {(Array.isArray(users) ? users : []).map((u) => (
                <tr key={u._id}>
                  <td>
                    <div className="table-user">
                      <span className="avatar">
                        {u.name?.charAt(0).toUpperCase()}
                      </span>
                      {u.name}
                    </div>
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <select
                      value={u.role}
                      onChange={(e) => updateRole(u._id, e.target.value)}
                    >
                      <option value="Admin">Admin</option>
                      <option value="Member">Member</option>
                    </select>
                  </td>
                  <td>
                    <span className={u.isActive ? "active-label" : "inactive-label"}>
                      {u.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td>
                    <button
                      className="secondary-button small-button"
                      onClick={() => toggleStatus(u)}
                    >
                      {u.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}