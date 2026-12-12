import express from "express";
import ai from "../config/gemini.js";

const router = express.Router();

router.get("/test", (req, res) => {
    res.send("AI Backend Testing Successfully");
});

router.post("/summarize", async (req, res) => {
    try {
        const { task } = req.body;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: `Summarize this text in 2 sentences: ${task}`,

        });

        res.json({
            message: response.text
        });

    } catch (error) {
        console.error("Error:", error);

        res.status(500).json({
            message: "AI Summarization Failed",
            error: error.message
        });
    }
});

export default router;