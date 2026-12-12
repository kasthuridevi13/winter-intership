import { Router } from "express";
import mongoose from "mongoose";
import Chat from "../models/chatModel.js";
import { generateAIResponse } from "../config/gemini.js";
import { chatRateLimit } from "../middleware/rateLimit.js";

const router = Router();

router.post("/chat", chatRateLimit, async (req, res, next) => {
  try {
    const message = String(req.body.message || "").trim();
    const chatId = req.body.chatId || null;
    const history = Array.isArray(req.body.history) ? req.body.history.slice(-16) : [];

    if (!message) return res.status(400).json({ message: "Please enter a message." });
    if (message.length > 12000) return res.status(400).json({ message: "Message is too long (12,000 character maximum)." });
    if (chatId && !mongoose.Types.ObjectId.isValid(chatId)) return res.status(400).json({ message: "Invalid chat ID" });

    const answer = await generateAIResponse(history, message);
    const chat = chatId ? await Chat.findById(chatId) : new Chat();
    if (!chat) return res.status(404).json({ message: "Chat not found" });

    if (!chat.messages.length) chat.title = message.slice(0, 42) + (message.length > 42 ? "…" : "");
    chat.messages.push({ role: "user", content: message });
    chat.messages.push({ role: "assistant", content: answer });
    await chat.save();

    res.json({ answer, chat });
  } catch (error) {
    console.error("Gemini chat error:", error);
    next(error);
  }
});

export default router;
