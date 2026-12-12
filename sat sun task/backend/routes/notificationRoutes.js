import express from "express";
import Notification from "../models/Notification.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = express.Router();

router.use(authMiddleware);

// GET NOTIFICATIONS
router.get("/", asyncHandler(async (req, res) => {
  const notifications = await Notification.find({
    recipient: req.user._id
  })
    .populate("sender", "name")
    .populate("task", "title status")
    .sort({ createdAt: -1 });

  res.json(notifications);
}));

// MARK ONE NOTIFICATION AS READ
router.patch("/:id/read", asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    {
      _id: req.params.id,
      recipient: req.user._id
    },
    { isRead: true },
    { new: true }
  );

  if (!notification) {
    return res.status(404).json({ message: "Notification not found" });
  }

  res.json({
    message: "Notification marked as read",
    notification
  });
}));

// MARK ALL NOTIFICATIONS AS READ
router.patch("/read-all", asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, isRead: false },
    { isRead: true }
  );

  res.json({ message: "All notifications marked as read" });
}));

// DELETE NOTIFICATION
router.delete("/:id", asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndDelete({
    _id: req.params.id,
    recipient: req.user._id
  });

  if (!notification) {
    return res.status(404).json({ message: "Notification not found" });
  }

  res.json({ message: "Notification deleted" });
}));

export default router;