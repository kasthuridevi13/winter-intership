import { useCallback, useEffect, useState } from "react";
import { toast, Toaster } from "sonner";
import Sidebar from "../components/Sidebar";
import MobileSidebar from "../components/MobileSidebar";
import ChatWindow from "../components/ChatWindow";
import ChatHeader from "../components/ChatHeader";
import ChatInput from "../components/ChatInput";
import { makeTitle } from "../lib/utils";

const API = "/api";

export default function ChatPage({ theme, setTheme }) {
  const [chats, setChats] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const loadChats = useCallback(async () => {
    try {
      const response = await fetch(`${API}/chats`);
      if (!response.ok) throw new Error("Could not load chats");
      const data = await response.json();
      setChats(data.chats || []);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useEffect(() => { loadChats(); }, [loadChats]);

  const newChat = () => {
    setActiveChat(null);
    setMessages([]);
    setSidebarOpen(false);
  };

  const selectChat = async (chat) => {
    try {
      const response = await fetch(`${API}/chats/${chat._id}`);
      if (!response.ok) throw new Error("Could not open chat");
      const data = await response.json();
      setActiveChat(data.chat);
      setMessages(data.chat.messages || []);
      setSidebarOpen(false);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const deleteChat = async (id) => {
    try {
      const response = await fetch(`${API}/chats/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not delete chat");
      setChats((current) => current.filter((chat) => chat._id !== id));
      if (activeChat?._id === id) newChat();
      toast.success("Chat deleted");
    } catch (error) { toast.error(error.message); }
  };

  const sendMessage = async (text) => {
    const userMessage = { role: "user", content: text, createdAt: new Date().toISOString() };
    const previous = messages;
    setMessages((current) => [...current, userMessage]);
    setLoading(true);
    try {
      const response = await fetch(`${API}/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatId: activeChat?._id || null,
          message: text,
          history: previous.slice(-16).map(({ role, content }) => ({ role, content }))
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Something went wrong");
      setMessages(data.chat.messages);
      setActiveChat(data.chat);
      await loadChats();
    } catch (error) {
      setMessages((current) => [...current, {
        role: "assistant", content: `Sorry, I couldn't complete that request. ${error.message}`,
        error: true, createdAt: new Date().toISOString()
      }]);
      toast.error(error.message);
    } finally { setLoading(false); }
  };

  const renameChat = async (id, title) => {
    try {
      const response = await fetch(`${API}/chats/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title })
      });
      if (!response.ok) throw new Error("Could not rename chat");
      await loadChats();
    } catch (error) { toast.error(error.message); }
  };

  return (
    <div className="app-shell">
      <Sidebar chats={chats} activeChat={activeChat} onNewChat={newChat}
        onSelectChat={selectChat} onDeleteChat={deleteChat} onRenameChat={renameChat}
        theme={theme} setTheme={setTheme} />
      <MobileSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)}
        chats={chats} activeChat={activeChat} onNewChat={newChat}
        onSelectChat={selectChat} onDeleteChat={deleteChat}
        theme={theme} setTheme={setTheme} />
      <main className="main-panel">
        <ChatHeader onOpenSidebar={() => setSidebarOpen(true)} activeChat={activeChat}
          theme={theme} setTheme={setTheme} />
        <ChatWindow messages={messages} loading={loading} onSuggestion={sendMessage} />
        <ChatInput onSend={sendMessage} disabled={loading} />
      </main>
      <Toaster theme={theme} position="top-center" />
    </div>
  );
}