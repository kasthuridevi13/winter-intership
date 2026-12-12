import express from "express";

import studentRoutes from "./routes/studentRoutes.js";
import collegeRoutes from "./routes/collegeRoutes.js";

const app = express();

app.use(express.json());

// Connect both routes
app.use("/api/students", studentRoutes);
app.use("/api/colleges", collegeRoutes);

export default app;

// Start server only when running directly
if (process.env.NODE_ENV !== "test") {
    app.listen(5000, () => {
        console.log("Server running on port 5000");
    });
}