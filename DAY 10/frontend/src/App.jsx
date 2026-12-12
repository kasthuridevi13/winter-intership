import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import "./App.css";
function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [socket, setSocket] = useState(null);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState("");
  // =========================
  // LOGIN
  // =========================

  const login = async () => {

    try {

      const response = await fetch("http://localhost:5000/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email,
          password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message);
        return;
      }

      setToken(data.token);
      setError("");

      console.log("Login successful");

    } catch (error) {

      console.log(error);
      setError("Unable to connect to server");

    }

  };


  // =========================
  // SOCKET CONNECTION
  // =========================

  useEffect(() => {

    if (!token) return;

    const newSocket = io("http://localhost:5000", {
      auth: {
        token: token
      }
    });

    setSocket(newSocket);

    newSocket.on("connect", () => {
      console.log("Socket connected");
    });

    newSocket.on("connect_error", (error) => {
      console.log("Socket authentication failed:", error.message);
    });

    newSocket.on("receiveAnnouncement", (data) => {

      setMessages((prev) => [...prev, data]);

    });

    return () => {
      newSocket.disconnect();
    };

  }, [token]);


  // =========================
  // SEND ANNOUNCEMENT
  // =========================

  const sendAnnouncement = () => {

    if (!message.trim()) return;

    if (!socket?.connected) {
      setError("Socket is not connected");
      return;
    }

    socket.emit("sendAnnouncement", message);

    setMessage("");

  };


  // =========================
  // LOGIN SCREEN
  // =========================

  if (!token) {

    return (

      <div>

        <h2>Student Login</h2>

        <input
          type="email"
          placeholder="Enter email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <br /><br />

        <input
          type="password"
          placeholder="Enter password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <br /><br />

        <button onClick={login}>
          Login
        </button>

        {error && <p>{error}</p>}

      </div>

    );

  }


  // =========================
  // ANNOUNCEMENT SCREEN
  // =========================

  return (

    <div>

      <h2>College Live Announcements</h2>

      <p>Logged in as: {email}</p>

      <input
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Enter announcement"
      />

      <button onClick={sendAnnouncement}>
        Send Announcement
      </button>

      <h3>Notifications: {messages.length}</h3>

      {messages.map((item, index) => (

        <p key={index}>
          <strong>{item.sender}:</strong> {item.message}
        </p>

      ))}

    </div>

  );

}

export default App;