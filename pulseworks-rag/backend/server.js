import express from "express";
import dotenv from "dotenv";

import documentRoutes from "./routes/documentRoutes.js";

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Home route
app.get("/", (req, res) => {
    res.status(200).send("AI Document Q&A Server Running");
});

// Document routes
app.use("/api/documents", documentRoutes);

// Handle undefined routes
app.use((req, res) => {
    res.status(404).json({
        error: {
            message: `Route ${req.method} ${req.originalUrl} not found.`
        }
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error("Error:", err.message);

    res.status(err.status || 500).json({
        error: {
            message: err.message || "Internal Server Error"
        }
    });
});

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
