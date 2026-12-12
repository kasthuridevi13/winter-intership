import express from "express";
import Message from "../models/Message.js";
import User from "../models/User.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = express.Router();

router.use(authMiddleware);

// GET AVAILABLE CHAT USERS
router.get("/contacts", asyncHandler(async (req, res) => {
  const users = await User.find({
    _id: { $ne: req.user._id },
    isActive: true
  }).select("name email role avatar lastSeen");

  res.json(users);
}));

// GET PRIVATE CHAT HISTORY
router.get("/:userId", asyncHandler(async (req, res) => {
  const otherUser = await User.findOne({
    _id: req.params.userId,
    isActive: true
  });

  if (!otherUser) {
    return res.status(404).json({ message: "User not found" });
  }

  const messages = await Message.find({
    $or: [
      { sender: req.user._id, receiver: otherUser._id },
      { sender: otherUser._id, receiver: req.user._id }
    ]
  })
    .sort({ createdAt: 1 })
    .populate("sender", "name avatar")
    .populate("receiver", "name avatar");

  await Message.updateMany(
    {
      sender: otherUser._id,
      receiver: req.user._id,
      read: false
    },
    { read: true }
  );

  res.json(messages);
}));

export default router;