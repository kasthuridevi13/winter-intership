import express from "express";
import User from "../models/User.js";
import Task from "../models/Task.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import roleMiddleware from "../middlewares/roleMiddleware.js";
import asyncHandler from "../utils/asyncHandler.js";
import logger from "../utils/logger.js";

const router = express.Router();

router.use(authMiddleware);

// GET OWN PROFILE
router.get("/me", (req, res) => {
  res.json(req.user);
});

// ADMIN: GET ALL USERS
router.get("/", roleMiddleware("Admin"), asyncHandler(async (req, res) => {
  const users = await User.find().select("-password").sort({ createdAt: -1 });
  res.json(users);
}));

// ADMIN: GET USER DETAILS
router.get("/:id", roleMiddleware("Admin"), asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select("-password");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  const tasks = await Task.find({ assignedTo: user._id })
    .populate("createdBy", "name");

  res.json({ user, tasks });
}));

// ADMIN: CHANGE USER ROLE
router.patch("/:id/role", roleMiddleware("Admin"), asyncHandler(async (req, res) => {
  const { role } = req.body;

  if (!["Admin", "Member"].includes(role)) {
    return res.status(400).json({ message: "Invalid role" });
  }

  if (req.user._id.toString() === req.params.id && role !== "Admin") {
    return res.status(400).json({ message: "You cannot remove your own admin role" });
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { role },
    { new: true, runValidators: true }
  ).select("-password");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  logger.info("User role updated", {
    admin: req.user._id,
    target: user._id,
    role
  });

  res.json({ message: "Role updated", user });
}));

// ADMIN: ACTIVATE OR DEACTIVATE USER
router.patch("/:id/status", roleMiddleware("Admin"), asyncHandler(async (req, res) => {
  const { isActive } = req.body;

  if (typeof isActive !== "boolean") {
    return res.status(400).json({ message: "isActive must be true or false" });
  }

  if (req.user._id.toString() === req.params.id && !isActive) {
    return res.status(400).json({ message: "You cannot deactivate yourself" });
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { isActive },
    { new: true }
  ).select("-password");

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  logger.info("User status changed", {
    admin: req.user._id,
    target: user._id,
    isActive
  });

  res.json({ message: "User status updated", user });
}));

// UPDATE OWN PROFILE
router.patch("/profile/update", asyncHandler(async (req, res) => {
  const { name } = req.body;

  if (!name || name.trim().length < 2) {
    return res.status(400).json({ message: "Valid name is required" });
  }

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { name: name.trim() },
    { new: true }
  ).select("-password");

  res.json({ message: "Profile updated", user });
}));

export default router;