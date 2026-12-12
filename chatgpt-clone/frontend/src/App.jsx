import { useEffect, useState } from "react";
import ChatPage from "./pages/ChatPage";
import "./App.css";

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("chat-theme") || "dark");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("chat-theme", theme);
  }, [theme]);
  return <ChatPage theme={theme} setTheme={setTheme} />;
}