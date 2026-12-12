import express from "express";
import Task from "../models/Task.js";
import User from "../models/User.js";
import Notification from "../models/Notification.js";
import ActivityLog from "../models/ActivityLog.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import roleMiddleware from "../middlewares/roleMiddleware.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = express.Router();

router.use(authMiddleware);

// CREATE TASK - ADMIN ONLY
router.post("/", roleMiddleware("Admin"), asyncHandler(async (req, res) => {
  const {
    title,
    description,
    priority,
    status,
    dueDate,
    assignedTo
  } = req.body;

  if (!title || !dueDate || !assignedTo) {
    return res.status(400).json({ message: "Title, due date and assignee are required" });
  }

  const member = await User.findOne({
    _id: assignedTo,
    isActive: true
  });

  if (!member) {
    return res.status(404).json({ message: "Active assignee not found" });
  }

  const task = await Task.create({
    title,
    description,
    priority,
    status,
    dueDate,
    assignedTo,
    createdBy: req.user._id
  });

  await task.populate([
    { path: "assignedTo", select: "name email" },
    { path: "createdBy", select: "name" }
  ]);

  await Notification.create({
    recipient: assignedTo,
    sender: req.user._id,
    message: `You have been assigned a task: ${title}`,
    type: "Task Assigned",
    task: task._id
  });

  await ActivityLog.create({
    user: req.user._id,
    action: "TASK_CREATED",
    details: `Created task: ${title}`,
    endpoint: req.originalUrl
  });

  const io = req.app.get("io");
  io?.to(`user:${assignedTo}`).emit("notification", {
    message: `New task assigned: ${title}`,
    taskId: task._id
  });

  res.status(201).json({ message: "Task created", task });
}));

// DASHBOARD STATISTICS
router.get("/stats", asyncHandler(async (req, res) => {
  const filter = req.user.role === "Admin"
    ? {}
    : { assignedTo: req.user._id };

  const tasks = await Task.find(filter);

  const stats = {
    total: tasks.length,
    pending: tasks.filter(t => t.status === "Pending").length,
    inProgress: tasks.filter(t => t.status === "In Progress").length,
    completed: tasks.filter(t => t.status === "Completed").length,
    recent: await Task.find(filter)
      .sort({ updatedAt: -1 })
      .limit(5)
      .populate("assignedTo", "name")
      .populate("createdBy", "name")
  };

  res.json(stats);
}));

// ACTIVITY FEED
router.get("/activity", asyncHandler(async (req, res) => {
  const filter = req.user.role === "Admin"
    ? {}
    : { user: req.user._id };

  const activities = await ActivityLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(20)
    .populate("user", "name");

  res.json(activities);
}));

// LIST TASKS WITH SEARCH AND FILTER
router.get("/", asyncHandler(async (req, res) => {
  const { search, status, priority, sort } = req.query;

  const filter = req.user.role === "Admin"
    ? {}
    : { assignedTo: req.user._id };

  if (search) {
    filter.title = { $regex: search, $options: "i" };
  }

  if (status) filter.status = status;
  if (priority) filter.priority = priority;

  const sortOptions = {
    priority: { priority: -1 },
    dueDate: { dueDate: 1 },
    newest: { createdAt: -1 }
  };

  const tasks = await Task.find(filter)
    .sort(sortOptions[sort] || { createdAt: -1 })
    .populate("assignedTo", "name email")
    .populate("createdBy", "name");

  res.json(tasks);
}));

// GET SINGLE TASK
router.get("/:id", asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id)
    .populate("assignedTo", "name email")
    .populate("createdBy", "name email");

  if (!task) {
    return res.status(404).json({ message: "Task not found" });
  }

  const authorized = req.user.role === "Admin" ||
    task.assignedTo._id.toString() === req.user._id.toString();

  if (!authorized) {
    return res.status(403).json({ message: "Access denied" });
  }

  res.json(task);
}));

// UPDATE TASK
router.patch("/:id", asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);

  if (!task) {
    return res.status(404).json({ message: "Task not found" });
  }

  const isAdmin = req.user.role === "Admin";
  const isAssigned = task.assignedTo.toString() === req.user._id.toString();

  if (!isAdmin && !isAssigned) {
    return res.status(403).json({ message: "Access denied" });
  }

  const { title, description, priority, status, dueDate, assignedTo } = req.body;

  if (!isAdmin && (
    title !== undefined ||
    description !== undefined ||
    priority !== undefined ||
    dueDate !== undefined ||
    assignedTo !== undefined
  )) {
    return res.status(403).json({ message: "Members can only update task status" });
  }

  if (status && !["Pending", "In Progress", "Completed"].includes(status)) {
    return res.status(400).json({ message: "Invalid task status" });
  }

  if (isAdmin && assignedTo) {
    const member = await User.findOne({ _id: assignedTo, isActive: true });
    if (!member) {
      return res.status(404).json({ message: "Active assignee not found" });
    }
  }

  const previousAssignee = task.assignedTo.toString();

  Object.assign(task, {
    ...(title !== undefined && isAdmin ? { title } : {}),
    ...(description !== undefined && isAdmin ? { description } : {}),
    ...(priority !== undefined && isAdmin ? { priority } : {}),
    ...(dueDate !== undefined && isAdmin ? { dueDate } : {}),
    ...(assignedTo !== undefined && isAdmin ? { assignedTo } : {}),
    ...(status !== undefined ? { status } : {})
  });

  await task.save();

  await ActivityLog.create({
    user: req.user._id,
    action: "TASK_UPDATED",
    details: `Updated task: ${task.title}`,
    endpoint: req.originalUrl
  });

  if (assignedTo && assignedTo !== previousAssignee) {
    await Notification.create({
      recipient: assignedTo,
      sender: req.user._id,
      message: `You have been assigned: ${task.title}`,
      type: "Task Assigned",
      task: task._id
    });

    req.app.get("io")?.to(`user:${assignedTo}`).emit("notification", {
      message: `New task assigned: ${task.title}`,
      taskId: task._id
    });
  } else {
    await Notification.create({
      recipient: task.assignedTo,
      sender: req.user._id,
      message: `Task updated: ${task.title}`,
      type: status === "Completed" ? "Task Completed" : "Task Updated",
      task: task._id
    });
  }

  await task.populate([
    { path: "assignedTo", select: "name email" },
    { path: "createdBy", select: "name" }
  ]);

  res.json({ message: "Task updated", task });
}));

// DELETE TASK - ADMIN ONLY
router.delete("/:id", roleMiddleware("Admin"), asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);

  if (!task) {
    return res.status(404).json({ message: "Task not found" });
  }

  await Task.findByIdAndDelete(req.params.id);

  await ActivityLog.create({
    user: req.user._id,
    action: "TASK_DELETED",
    details: `Deleted task: ${task.title}`,
    endpoint: req.originalUrl
  });

  res.json({ message: "Task deleted successfully" });
}));

export default router;