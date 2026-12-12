import express from "express";
import ai from "../config/gemini.js";
import Task from "../models/Task.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = express.Router();

router.use(authMiddleware);

router.post(
  "/summarize/:id",
  asyncHandler(async (req, res) => {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    const authorized = req.user.role === "Admin" ||
      task.assignedTo.toString() === req.user._id.toString();

    if (!authorized) {
      return res.status(403).json({ message: "Access denied" });
    }

    if (!task.description.trim()) {
      return res.status(400).json({ message: "Task description is empty" });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: `
        Summarize the following task in simple language.
        Provide:
        1. Main objective
        2. Important activities
        3. Expected outcome

        Task title: ${task.title}
        Task description: ${task.description}

        Keep the summary short and clear.
      `
    });

    res.json({
      summary: response.text
    });
  })
);

export default router;