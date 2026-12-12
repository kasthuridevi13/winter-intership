import express from "express";
import multer from "multer";
import { randomUUID } from "crypto";

import pinecone from "../config/pinecone.js";
import gemini from "../config/gemini.js";
import OpenAI from "openai";

const router = express.Router();

// OpenAI connection
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

// Multer configuration
const upload = multer({
    storage: multer.memoryStorage(),
    fileFilter: (req, file, cb) => {
        if (file.mimetype === "text/plain" || file.originalname.endsWith(".txt")) {
            cb(null, true);
        } else {
            cb(new Error("Only TXT files are allowed"));
        }
    },
    limits: {
        fileSize: 5 * 1024 * 1024
    }
});

// Pinecone index
const index = pinecone.index(process.env.PINECONE_INDEX);

// Text chunking function
function splitText(text, chunkSize = 1000) {
    const chunks = [];

    for (let i = 0; i < text.length; i += chunkSize) {
        chunks.push(text.slice(i, i + chunkSize));
    }

    return chunks;
}

// Generate Gemini embeddings
async function generateEmbedding(text) {
    const response = await gemini.models.embedContent({
        model: "gemini-embedding-001",
        contents: text,
        config: {
            outputDimensionality: 1536
        }
    });

    return response.embeddings[0].values;
}


// ===================================
// A. DOCUMENT UPLOAD API
// ===================================

router.post("/upload", upload.single("file"), async (req, res) => {

    try {

        if (!req.file) {
            return res.status(400).json({
                message: "Please upload a TXT file"
            });
        }

        // Extract text
        const text = req.file.buffer.toString("utf-8");

        // Split text into chunks
        const chunks = splitText(text);

        // Generate embeddings and store in Pinecone
        const vectors = [];

        for (let i = 0; i < chunks.length; i++) {

            const embedding = await generateEmbedding(chunks[i]);

            vectors.push({
                id: randomUUID(),
                values: embedding,
                metadata: {
                    text: chunks[i],
                    fileName: req.file.originalname,
                    chunkNumber: i + 1
                }
            });

        }

        // Store vectors
        await index.upsert(vectors);

        res.status(200).json({
            message: "Document Uploaded Successfully",
            fileName: req.file.originalname,
            totalChunks: chunks.length
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Document Upload Failed",
            error: error.message
        });

    }

});


// ===================================
// B. QUESTION & ANSWER API
// ===================================

router.post("/ask", async (req, res) => {

    try {

        const { question } = req.body;

        if (!question || !question.trim()) {
            return res.status(400).json({
                message: "Please provide a question"
            });
        }

        // Generate question embedding
        const questionEmbedding = await generateEmbedding(question);

        // Search Pinecone for top 3 matching chunks
        const searchResults = await index.query({
            vector: questionEmbedding,
            topK: 3,
            includeMetadata: true
        });

        // Retrieve matching text
        const context = searchResults.matches
            .map(match => match.metadata.text)
            .join("\n\n");

        if (!context) {
            return res.status(404).json({
                message: "No relevant document information found"
            });
        }

        // Send context and question to OpenAI
        const completion = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
                {
                    role: "system",
                    content: "Answer the user's question using only the provided document context. If the answer is not available in the context, say that the document does not contain the answer."
                },
                {
                    role: "user",
                    content: `Context:\n${context}\n\nQuestion:\n${question}`
                }
            ]
        });

        const answer = completion.choices[0].message.content;

        res.status(200).json({
            question,
            answer
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            message: "Question Answer Failed",
            error: error.message
        });

    }

});

export default router;