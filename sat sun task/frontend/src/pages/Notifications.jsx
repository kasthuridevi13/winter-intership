import { useEffect, useState } from "react";
import api from "../services/api";

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    try {
      const { data } = await api.get("/notifications");
      setNotifications(data.notifications || data);
    } catch (err) {
      console.error("Unable to load notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      loadNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      loadNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const deleteNotification = async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      loadNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <h1>Notifications</h1>
          <p className="muted">Stay updated with workspace activity</p>
        </div>

        <button className="secondary-button" onClick={markAllRead}>
          Mark all as read
        </button>
      </div>

      {loading ? (
        <div className="page-center">Loading notifications...</div>
      ) : notifications.length ? (
        <div className="notification-list">
          {notifications.map((n) => (
            <div className={`notification-item ${n.isRead ? "read" : "unread"}`} key={n._id}>
              <div className="notification-icon">♧</div>
              <div className="notification-content">
                <strong>{n.message}</strong>
                <p className="muted">
                  {n.createdAt ? new Date(n.createdAt).toLocaleString() : ""}
                </p>
                {!n.isRead && (
                  <button className="text-button" onClick={() => markRead(n._id)}>
                    Mark as read
                  </button>
                )}
              </div>
              <button
                className="icon-button"
                onClick={() => deleteNotification(n._id)}
                title="Delete notification"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">You're all caught up. No notifications.</div>
      )}
    </div>
  );
}