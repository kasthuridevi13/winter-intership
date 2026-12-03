
import express from "express";

import {
    registerUser,
    loginUser,
    getProfile,
    logoutUser
} from "../controllers/authController.js";

import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

// REGISTER
router.post("/register", registerUser);

// LOGIN
router.post("/login", loginUser);

// LOGOUT
router.post("/logout", logoutUser);

// PROTECTED PROFILE
router.get("/profile", authMiddleware, getProfile);

// ADMIN ONLY ROUTE
router.get(
    "/admin",
    authMiddleware,
    roleMiddleware("admin"),
    (req, res) => {
        res.status(200).json({
            message: "Welcome Admin! You have access to this route."
        });
    }
);

// USER ONLY ROUTE
router.get(
    "/user",
    authMiddleware,
    roleMiddleware("user"),
    (req, res) => {
        res.status(200).json({
            message: "Welcome User! You have access to this route."
        });
    }
);

export default router;
