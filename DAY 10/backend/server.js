import express from "express";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import cors from "cors"

dotenv.config();

const app = express();

// Middleware to read JSON data
app.use(express.json());


app.use(cors({
    origin: ["http://localhost:5173", "http://localhost:5174"]
}));


// Check environment variable
if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing in .env file");
}

// Create HTTP server
const port = process.env.PORT || 5000;
const server = app.listen(port, (err) => {
    if (err) {
        console.error("Failed to start server:", err.message);
        process.exit(1);
    }
    console.log(`Server running on port ${port}`);
});

// Attach Socket.io
const io = new Server(server, {
    cors: {
        origin: ["http://localhost:5173", "http://localhost:5174"]
    }
});

// Normal HTTP route
app.get("/", (req, res) => {
    res.send("Welcome to College Communication System");
});


// ===============================
// LOGIN ROUTE - JWT AUTHENTICATION
// ===============================

app.post("/login", (req, res) => {

    const { email, password } = req.body;

    // Demo credentials
    if (
        email === "student@gmail.com" &&
        password === "123456"
    ) {

        // Generate JWT token
        const token = jwt.sign(
            {
                id: "101",
                email: email
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1h"
            }
        );

        return res.json({
            message: "Login successful",
            token: token
        });

    }

    return res.status(401).json({
        message: "Invalid credentials"
    });

});


// ===============================
// SOCKET.IO JWT AUTHENTICATION
// ===============================

io.use((socket, next) => {

    // Get token from frontend
    const token = socket.handshake.auth.token;

    if (!token) {
        return next(new Error("Unauthorized"));
    }

    try {

        // Verify JWT token
        const user = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Store authenticated user
        socket.user = user;

        next();

    } catch (error) {

        next(new Error("Invalid token"));

    }

});


// ===============================
// SOCKET.IO CONNECTION
// ===============================

io.on("connection", (socket) => {

    console.log("User connected");

    console.log(
        "Connected user:",
        socket.user.email
    );


    // Receive announcement
    socket.on("sendAnnouncement", (message) => {

        console.log(
            "Message from:",
            socket.user.email
        );

        // Broadcast announcement
        io.emit("receiveAnnouncement", {
            sender: socket.user.email,
            message: message
        });

    });


    // Detect disconnection
    socket.on("disconnect", () => {

        console.log(
            "User disconnected:",
            socket.user.email
        );

    });

});