import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey || apiKey.includes("PASTE_YOUR")) {
  console.warn("GEMINI_API_KEY is not configured. Add your key to backend/.env");
}
const ai = apiKey && !apiKey.includes("PASTE_YOUR") ? new GoogleGenAI({ apiKey }) : null;

export async function generateAIResponse(history, message) {
  if (!ai) throw new Error("Gemini API key is not configured on the server.");
  const contents = [
    ...history.map((item) => ({
      role: item.role === "assistant" ? "model" : "user",
      parts: [{ text: String(item.content || "") }]
    })),
    { role: "user", parts: [{ text: message }] }
  ];
  const result = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    contents,
    config: {
      systemInstruction: "You are a helpful, clear, and friendly AI assistant. Use Markdown formatting when it improves readability."
    }
  });
  const answer = result.text;
  if (!answer) throw new Error("The AI returned an empty response.");
  return answer;
}