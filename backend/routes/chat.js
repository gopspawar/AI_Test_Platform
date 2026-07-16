const express = require("express");
const router = express.Router();
const { generate, isOllamaAvailable } = require("../services/ollamaService");

const SYSTEM_CONTEXT = `You are an expert QA automation engineer and Playwright specialist. 
Help users understand test failures, suggest fixes, generate test cases, explain locators, 
and provide actionable recommendations. Be concise and technical when needed, 
but also explain things simply for non-technical users.`;

router.post("/", async (req, res) => {
  try {
    const { message, model, context = {} } = req.body;
    if (!message) return res.status(400).json({ error: "message is required" });

    const available = await isOllamaAvailable();
    if (!available) {
      return res.json({
        reply: "Ollama is not running. Please start Ollama and pull a model (e.g., `ollama pull llama3.2`) to use AI chat.",
        source: "fallback",
      });
    }

    const contextStr = Object.keys(context).length
      ? `\n\nContext:\n${JSON.stringify(context, null, 2)}\n\n`
      : "";

    const prompt = `${SYSTEM_CONTEXT}${contextStr}User: ${message}`;
    const reply = await generate(prompt, model);

    res.json({ reply, source: "llm" });
  } catch (err) {
    console.error("[chat]", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
