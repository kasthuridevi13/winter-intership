import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import ChatWindow from "../components/ChatWindow";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

export default function Chat() {
  const { user } = useAuth();
  const socketRef = useRef(null);

  const [contacts, setContacts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);

  useEffect(() => {
    api.get("/chat/contacts")
      .then(({ data }) => setContacts(data.contacts || data))
      .catch(console.error);

    const socket = io(SOCKET_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"]
    });

    socketRef.current = socket;

    socket.on("online-users", (users) => setOnlineUsers(users));
    socket.on("receive-message", (message) => {
      setMessages((previous) => [...previous, message]);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const openChat = async (contact) => {
    setSelected(contact);
    setMessages([]);

    try {
      const { data } = await api.get(`/chat/${contact._id}`);
      setMessages(data.messages || data);
    } catch (err) {
      console.error("Unable to load messages:", err);
    }
  };

  const sendMessage = (content) => {
    if (!selected || !socketRef.current) return;

    socketRef.current.emit("private-message", {
      receiverId: selected._id,
      content
    });
  };

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <h1>Team Chat</h1>
          <p className="muted">Communicate with your workspace members</p>
        </div>
      </div>

      <div className="chat-layout">
        <aside className="contact-list">
          <h3>Contacts</h3>

          {contacts.map((contact) => (
            <button
              key={contact._id}
              className={`contact-item ${selected?._id === contact._id ? "selected" : ""}`}
              onClick={() => openChat(contact)}
            >
              <span className="avatar">{contact.name?.charAt(0).toUpperCase()}</span>
              <span className="contact-info">
                <strong>{contact.name}</strong>
                <small>
                  {onlineUsers.includes(contact._id) ? "Online" : "Offline"}
                </small>
              </span>
              <span className={onlineUsers.includes(contact._id) ? "online-dot" : "offline-dot"} />
            </button>
          ))}
        </aside>

        <section className="chat-main">
          {selected ? (
            <>
              <div className="chat-header">
                <strong>{selected.name}</strong>
                <small>{onlineUsers.includes(selected._id) ? "Online" : "Offline"}</small>
              </div>
              <ChatWindow
                messages={messages}
                onSend={sendMessage}
                currentUserId={user?._id}
              />
            </>
          ) : (
            <div className="empty-state">Select a contact to start chatting.</div>
          )}
        </section>
      </div>
    </div>
  );
}