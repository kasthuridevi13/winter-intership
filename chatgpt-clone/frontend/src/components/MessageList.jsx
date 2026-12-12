import Message from "./Message";
export default function MessageList({ messages }) {
  return <div className="message-list">{messages.map((message, index) =>
    <Message key={`${message._id || message.createdAt || index}-${index}`} message={message}/>)}</div>;
}