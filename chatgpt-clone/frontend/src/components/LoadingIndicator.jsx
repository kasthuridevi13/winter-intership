import { Bot } from "lucide-react";
export default function LoadingIndicator() {
  return <div className="message-row assistant-message loading-row">
    <div className="message-avatar assistant-avatar"><Bot size={19}/></div>
    <div className="message-body"><div className="message-author">ChatGPT</div><div className="typing-indicator"><i/><i/><i/></div></div>
  </div>;
}