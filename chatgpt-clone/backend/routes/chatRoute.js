import { Router } from "express";
import mongoose from "mongoose";
import Chat from "../models/chatModel.js";

const router = Router();
const validId = (id) => mongoose.Types.ObjectId.isValid(id);

router.get("/", async (_req, res, next) => {
  try {
    const chats = await Chat.find({}, "title updatedAt").sort({ updatedAt: -1 }).lean();
    res.json({ chats });
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid chat ID" });
    const chat = await Chat.findById(req.params.id);
    if (!chat) return res.status(404).json({ message: "Chat not found" });
    res.json({ chat });
  } catch (error) { next(error); }
});

router.patch("/:id", async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid chat ID" });
    const title = String(req.body.title || "").trim().slice(0, 80);
    if (!title) return res.status(400).json({ message: "Title cannot be empty" });
    const chat = await Chat.findByIdAndUpdate(req.params.id, { title }, { new: true });
    if (!chat) return res.status(404).json({ message: "Chat not found" });
    res.json({ chat });
  } catch (error) { next(error); }
});

router.delete("/:id", async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: "Invalid chat ID" });
    const chat = await Chat.findByIdAndDelete(req.params.id);
    if (!chat) return res.status(404).json({ message: "Chat not found" });
    res.json({ message: "Chat deleted" });
  } catch (error) { next(error); }
});

export default router;