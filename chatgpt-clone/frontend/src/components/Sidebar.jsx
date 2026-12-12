import { useState } from "react";
import { Bot, MessageSquare, Plus, Search, PanelLeftClose, MoreHorizontal, Trash2, Pencil, Sparkles } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import { makeTitle } from "../lib/utils";

export default function Sidebar({ chats, activeChat, onNewChat, onSelectChat, onDeleteChat, onRenameChat, theme, setTheme }) {
  const [search, setSearch] = useState("");
  const [menuId, setMenuId] = useState(null);
  const filtered = chats.filter((chat) => (chat.title || "").toLowerCase().includes(search.toLowerCase()));
  const rename = (chat) => {
    const title = window.prompt("Enter a new chat title", chat.title);
    if (title?.trim()) onRenameChat(chat._id, title.trim());
    setMenuId(null);
  };
  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <a className="brand" href="#" onClick={(e) => { e.preventDefault(); onNewChat(); }}><span className="brand-mark"><Bot size={21}/></span><span>ChatGPT</span></a>
        <button className="icon-button collapse-button" aria-label="Close sidebar"><PanelLeftClose size={19}/></button>
      </div>
      <button className="new-chat-button" onClick={onNewChat}><Plus size={18}/> New chat</button>
      <label className="sidebar-search"><Search size={16}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chats"/></label>
      <div className="history-heading">Your chats</div>
      <div className="chat-history">
        {filtered.map((chat) => <div className={`history-item ${activeChat?._id === chat._id ? "selected" : ""}`} key={chat._id}>
          <button className="history-select" onClick={() => onSelectChat(chat)}><MessageSquare size={15}/><span>{makeTitle(chat.title)}</span></button>
          <button className="history-more" onClick={() => setMenuId(menuId === chat._id ? null : chat._id)} aria-label="Chat options"><MoreHorizontal size={17}/></button>
          {menuId === chat._id && <div className="history-menu">
            <button onClick={() => rename(chat)}><Pencil size={14}/> Rename</button>
            <button onClick={() => { onDeleteChat(chat._id); setMenuId(null); }}><Trash2 size={14}/> Delete</button>
          </div>}
        </div>)}
        {filtered.length === 0 && <p className="empty-history">{search ? "No matching chats" : "Your conversations will appear here."}</p>}
      </div>
      <div className="sidebar-footer">
        <div className="profile-avatar">U</div><div className="profile-copy"><strong>My account</strong><span>Personal workspace</span></div>
        <ThemeToggle theme={theme} setTheme={setTheme}/>
      </div>
    </aside>
  );
}