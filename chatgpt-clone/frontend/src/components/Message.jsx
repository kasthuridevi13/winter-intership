import { useState } from "react";
import { Bot, UserRound, Copy, Check, ThumbsUp, ThumbsDown, RefreshCw } from "lucide-react";

function renderContent(content = "") {
  const blocks = content.split(/```([\s\S]*?)```/g);
  return blocks.map((part, index) => index % 2 === 1
    ? <pre className="code-block" key={index}><code>{part.replace(/^\w+\n/, "")}</code></pre>
    : <span className="message-text" key={index}>{part.split("\n").map((line, i) => <span key={i}>{line}{i < part.split("\n").length - 1 && <br/>}</span>)}</span>);
}
export default function Message({ message }) {
  const [copied, setCopied] = useState(false);
  const user = message.role === "user";
  const copy = async () => {
    await navigator.clipboard.writeText(message.content || "");
    setCopied(true); setTimeout(() => setCopied(false), 1400);
  };
  return <article className={`message-row ${user ? "user-message" : "assistant-message"}`}>
    <div className={`message-avatar ${user ? "user-avatar" : "assistant-avatar"}`}>{user ? <UserRound size={18}/> : <Bot size={19}/>}</div>
    <div className="message-body">
      <div className="message-author">{user ? "You" : "ChatGPT"}</div>
      <div className="message-content">{renderContent(message.content)}</div>
      {!user && <div className="message-tools">
        <button onClick={copy} title="Copy"><>{copied ? <Check size={15}/> : <Copy size={15}/>}</></button>
        <button title="Good response"><ThumbsUp size={15}/></button><button title="Bad response"><ThumbsDown size={15}/></button>
      </div>}
    </div>
  </article>;
}