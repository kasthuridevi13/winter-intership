import { useState, useEffect } from "react";

const API_URL = "http://localhost:5000/api/users";

const emptyForm = { fullName: "", email: "", age: "", role: "student" };

export default function App() {
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Fetching all users
  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error("Failed to fetch users");
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : data.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Loading users using useEffect
  useEffect(() => {
    fetchUsers();
  }, []);

  // Managing form data using useState
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  // Creating users
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError("");
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, age: Number(form.age) }),
      });
      if (!res.ok) throw new Error("Failed to create user");
      setForm(emptyForm);
      fetchUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  // Deleting users
  const handleDelete = async (id) => {
    try {
      setError("");
      const res = await fetch(`${API_URL}/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete user");
      setUsers((prev) => prev.filter((u) => (u._id || u.id) !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="container">
      <h1>User Management</h1>

      <form className="card form" onSubmit={handleSubmit}>
        <h2>Add New User</h2>

        <label>
          Full Name
          <input
            type="text"
            name="fullName"
            placeholder="Enter your name"
            value={form.fullName}
            onChange={handleChange}
            required
          />
        </label>

        <label>
          Email
          <input
            type="email"
            name="email"
            placeholder="Enter your email"
            value={form.email}
            onChange={handleChange}
            required
          />
        </label>

        <label>
          Age
          <input
            type="number"
            name="age"
            placeholder="Enter age"
            min="1"
            value={form.age}
            onChange={handleChange}
            required
          />
        </label>

        <label>
          Role
          <select name="role" value={form.role} onChange={handleChange}>
            <option value="student">student</option>
            <option value="teacher">teacher</option>
            <option value="admin">admin</option>
          </select>
        </label>

        <button type="submit" className="btn primary">
          Create User
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      <div className="card">
        <h2>All Users</h2>
        {loading ? (
          <p>Loading...</p>
        ) : users.length === 0 ? (
          <p className="muted">No users found.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Full Name</th>
                <th>Email</th>
                <th>Age</th>
                <th>Role</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const id = u._id || u.id;
                return (
                  <tr key={id}>
                    <td>{u.fullName || u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.age}</td>
                    <td>{u.role}</td>
                    <td>
                      <button
                        className="btn danger"
                        onClick={() => handleDelete(id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
