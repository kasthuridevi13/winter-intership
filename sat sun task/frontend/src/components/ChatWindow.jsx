import { useEffect, useRef, useState } from "react";

export default function ChatWindow({ messages, onSend, currentUserId }) {
  const [content, setContent] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const submit = (e) => {
    e.preventDefault();
    if (!content.trim()) return;
    onSend(content.trim());
    setContent("");
  };

  return (
    <div className="chat-window">
      <div className="chat-messages">
        {messages.map((message) => {
          const senderId = message.sender?._id || message.sender;
          const own = String(senderId) === String(currentUserId);

          return (
            <div className={`message-row ${own ? "own-message" : ""}`} key={message._id}>
              <div className="message-bubble">
                <p>{message.content}</p>
                <small>
                  {message.createdAt
                    ? new Date(message.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                      })
                    : ""}
                </small>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form className="chat-input" onSubmit={submit}>
        <input
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write a message..."
        />
        <button className="primary-button">Send</button>
      </form>
    </div>
  );
}