import { useState } from "react";
import { ArrowUp, Paperclip, AudioLines } from "lucide-react";

export default function ChatInput({ onSend, disabled }) {
  const [value, setValue] = useState("");
  const submit = (event) => {
    event.preventDefault();
    const text = value.trim();
    if (!text || disabled) return;
    onSend(text); setValue("");
  };
  const keyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) submit(event);
  };
  return <div className="composer-area">
    <form className="composer" onSubmit={submit}>
      <button type="button" className="composer-tool" title="Attachments (coming soon)" disabled><Paperclip size={19}/></button>
      <textarea value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={keyDown}
        placeholder="Message ChatGPT" rows={1} disabled={disabled} aria-label="Message ChatGPT"/>
      <button type="button" className="composer-tool voice-button" title="Voice input (coming soon)" disabled><AudioLines size={19}/></button>
      <button type="submit" className={`send-button ${value.trim() ? "active" : ""}`} disabled={!value.trim() || disabled} aria-label="Send message"><ArrowUp size={19}/></button>
    </form>
    <p className="disclaimer">ChatGPT can make mistakes. Check important info.</p>
  </div>;
}