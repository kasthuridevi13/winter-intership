import express from "express";
import bcrypt from "bcrypt";
import User from "../models/User.js";
import authMiddleware from "../middlewares/authMiddleware.js";
import generateToken from "../utils/generateToken.js";
import asyncHandler from "../utils/asyncHandler.js";
import logger from "../utils/logger.js";

const router = express.Router();

// REGISTER
router.post("/register", asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: "All fields are required" });
  }

  if (password.length < 8) {
    return res.status(400).json({ message: "Password must contain at least 8 characters" });
  }

  const normalizedEmail = email.toLowerCase().trim();

  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    return res.status(409).json({ message: "Email already registered" });
  }

  const adminExists = await User.exists({ role: "Admin" });

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await User.create({
    name,
    email: normalizedEmail,
    password: hashedPassword,
    role: adminExists ? "Member" : "Admin"
  });

  setAuthCookie(res, user._id);

  logger.info("User registered", {
    userId: user._id,
    email: user.email
  });

  res.status(201).json({
    message: "Registration successful",
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
}));

const setAuthCookie = (res, userId) => {
  const token = generateToken(userId);
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60 * 1000
  });
};

// LOGIN
router.post("/login", asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password required" });
  }

  const user = await User.findOne({
    email: email.toLowerCase().trim()
  }).select("+password");

  if (!user || !(await bcrypt.compare(password, user.password))) {
    logger.warn("Failed login attempt", { email });
    return res.status(401).json({ message: "Invalid email or password" });
  }

  if (!user.isActive) {
    return res.status(403).json({ message: "Account is deactivated" });
  }

  setAuthCookie(res, user._id);

  logger.info("User logged in", { userId: user._id });

  res.json({
    message: "Login successful",
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  });
}));

// LOGOUT
router.post("/logout", authMiddleware, asyncHandler(async (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/"
  });

  logger.info("User logged out", { userId: req.user._id });

  res.json({ message: "Logged out successfully" });
}));

// CURRENT USER
router.get("/me", authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

export default router;