import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Sidebar() {
  const { user } = useAuth();

  const links = [
    { name: "Dashboard", path: "/dashboard", icon: "▦" },
    { name: "Tasks", path: "/tasks", icon: "✓" },
    { name: "Chat", path: "/chat", icon: "◉" },
    { name: "Notifications", path: "/notifications", icon: "♧" },
    { name: "Profile", path: "/profile", icon: "♙" },
    { name: "Settings", path: "/settings", icon: "⚙" }
  ];

  if (user?.role === "Admin") {
    links.splice(2, 0, {
      name: "Users",
      path: "/users",
      icon: "♧"
    });
  }

  return (
    <aside className="sidebar">
      <p className="sidebar-label">WORKSPACE</p>

      <nav>
        {links.map((link) => (
          <NavLink
            key={link.path}
            to={link.path}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <span>{link.icon}</span>
            {link.name}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="avatar">{user?.name?.charAt(0).toUpperCase()}</div>
        <div>
          <p>{user?.name}</p>
          <small>{user?.role}</small>
        </div>
      </div>
    </aside>
  );
}