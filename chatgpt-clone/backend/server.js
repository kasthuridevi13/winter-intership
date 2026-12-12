import "dotenv/config";
import express from "express";
import cors from "cors";
import { connectDB } from "./config/db.js";
import chatRoutes from "./routes/chatRoute.js";
import geminiRoutes from "./routes/geminiRoute.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));
app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "chatbot-api" }));
app.use("/api/chats", chatRoutes);
app.use("/api/ai", geminiRoutes);

app.use((req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` }));
app.use((error, _req, res, _next) => {
  const status = error.status || 500;
  res.status(status).json({ message: status === 500 ? (error.message || "Internal server error") : error.message });
});

connectDB()
  .then(() => app.listen(PORT, () => console.log(`API running at http://localhost:${PORT}`)))
  .catch((error) => {
    console.error("Could not start backend:", error.message);
    process.exit(1);
  });