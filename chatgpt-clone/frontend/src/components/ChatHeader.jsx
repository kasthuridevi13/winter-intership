import { Menu, PanelLeft, Sparkles, ChevronDown } from "lucide-react";
import ThemeToggle from "./ThemeToggle";

export default function ChatHeader({ onOpenSidebar, activeChat, theme, setTheme }) {
  return (
    <header className="chat-header">
      <button className="icon-button mobile-menu" onClick={onOpenSidebar} aria-label="Open menu"><Menu size={21}/></button>
      <button className="model-picker"><span>ChatGPT</span><ChevronDown size={15}/></button>
      <div className="header-actions">
        <span className="model-label"><Sparkles size={14}/> Gemini AI</span>
        <ThemeToggle theme={theme} setTheme={setTheme}/>
      </div>
    </header>
  );
}