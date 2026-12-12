import express from "express";
import { Readable } from "stream";
import cloudinary from "../config/cloudinary.js";
import Task from "../models/Task.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import uploadMiddleware from "../middlewares/uploadMiddleware.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = express.Router();

router.use(authMiddleware);

router.post(
  "/task/:id",
  uploadMiddleware.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ message: "Please select a file" });
    }

    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    const authorized = req.user.role === "Admin" ||
      task.assignedTo.toString() === req.user._id.toString();

    if (!authorized) {
      return res.status(403).json({ message: "Access denied" });
    }

    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "pulseworks/tasks",
          resource_type: "auto",
          allowed_formats: ["jpg", "jpeg", "png", "webp", "pdf"]
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );

      Readable.from(req.file.buffer).pipe(stream);
    });

    task.attachment = {
      url: uploadResult.secure_url,
      publicId: uploadResult.public_id,
      fileName: req.file.originalname
    };

    await task.save();

    res.json({
      message: "File uploaded successfully",
      attachment: task.attachment
    });
  })
);

export default router;