import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Message from "../models/Message.js";

const initializeSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL,
      credentials: true
    }
  });

  // Authenticate socket using JWT cookie
  io.use(async (socket, next) => {
    try {
      const cookieHeader = socket.handshake.headers.cookie || "";

      const token = cookieHeader
        .split(";")
        .map(item => item.trim())
        .find(item => item.startsWith("token="))
        ?.substring(6);

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(
        decodeURIComponent(token),
        process.env.JWT_SECRET
      );

      const user = await User.findById(decoded.id);

      if (!user || !user.isActive) {
        return next(new Error("Unauthorized"));
      }

      socket.user = user;

      next();
    } catch {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.user._id.toString();

    socket.join(`user:${userId}`);

    socket.broadcast.emit("user-online", {
      userId,
      name: socket.user.name
    });

    socket.on("private-message", async (data, callback) => {
      try {
        const { receiverId, content } = data || {};

        if (
          typeof receiverId !== "string" ||
          typeof content !== "string" ||
          !content.trim() ||
          content.length > 5000
        ) {
          throw new Error("Invalid message");
        }

        const receiver = await User.findOne({
          _id: receiverId,
          isActive: true
        });

        if (!receiver) {
          throw new Error("Receiver not found");
        }

        const message = await Message.create({
          sender: userId,
          receiver: receiverId,
          content: content.trim()
        });

        const populatedMessage = await Message.findById(message._id)
          .populate("sender", "name avatar")
          .populate("receiver", "name avatar");

        io.to(`user:${receiverId}`).emit(
          "private-message",
          populatedMessage
        );

        socket.emit("private-message", populatedMessage);

        if (typeof callback === "function") {
          callback({ success: true, message: populatedMessage });
        }
      } catch (error) {
        if (typeof callback === "function") {
          callback({ success: false, message: error.message });
        }
      }
    });

    socket.on("disconnect", async () => {
      await User.findByIdAndUpdate(userId, {
        lastSeen: new Date()
      });

      socket.broadcast.emit("user-offline", { userId });
    });
  });

  return io;
};

export default initializeSocket;