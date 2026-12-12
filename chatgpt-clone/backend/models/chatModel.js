import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
}, { _id: true });

const chatSchema = new mongoose.Schema({
  title: { type: String, default: "New chat", trim: true },
  messages: { type: [messageSchema], default: [] }
}, { timestamps: true });

chatSchema.index({ updatedAt: -1 });
export default mongoose.models.Chat || mongoose.model("Chat", chatSchema);