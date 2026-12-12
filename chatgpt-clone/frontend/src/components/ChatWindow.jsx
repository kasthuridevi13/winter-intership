import { useEffect, useRef } from "react";
import { Sparkles, Code2, Lightbulb, PenLine } from "lucide-react";
import MessageList from "./MessageList";
import LoadingIndicator from "./LoadingIndicator";

const suggestions = [
  { icon: <Lightbulb size={18}/>, title: "Explain a concept", text: "Explain a difficult concept in simple terms" },
  { icon: <Code2 size={18}/>, title: "Write some code", text: "Help me write a clean JavaScript function" },
  { icon: <PenLine size={18}/>, title: "Write something", text: "Help me write a professional email" },
  { icon: <Sparkles size={18}/>, title: "Brainstorm ideas", text: "Give me creative ideas for a new project" }
];

export default function ChatWindow({ messages, loading, onSuggestion }) {
  const bottomRef = useRef(null);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);
  return <section className={`chat-window ${messages.length ? "has-messages" : "welcome-window"}`}>
    {messages.length === 0 ? <div className="welcome-content">
      <div className="welcome-logo"><Sparkles size={27}/></div>
      <h1>What can I help with?</h1>
      <p className="welcome-subtitle">Ask anything. Get a helpful answer.</p>
      <div className="suggestion-grid">
        {suggestions.map((item) => <button className="suggestion-card" key={item.title} onClick={() => onSuggestion(item.text)}>
          <span className="suggestion-icon">{item.icon}</span><span><strong>{item.title}</strong><small>{item.text}</small></span>
        </button>)}
      </div>
    </div> : <div className="message-container">
      <MessageList messages={messages}/>
      {loading && <LoadingIndicator/>}
      <div ref={bottomRef}/>
    </div>}
  </section>;
}