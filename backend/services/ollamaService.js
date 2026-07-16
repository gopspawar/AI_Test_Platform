const axios = require("axios");

const OLLAMA_HOST = process.env.OLLAMA_HOST || "http://127.0.0.1:11434";
const DEFAULT_MODEL = process.env.OLLAMA_DEFAULT_MODEL || "llama3.2";
const TIMEOUT = parseInt(process.env.OLLAMA_TIMEOUT || "180000");

/**
 * List available Ollama models
 */
async function listModels() {
  try {
    const res = await axios.get(`${OLLAMA_HOST}/api/tags`, { timeout: 5000 });
    return (res.data.models || []).map((m) => ({ ...m, name: m.name.replace(/:latest$/, "") }));
  } catch {
    return [];
  }
}

/**
 * Check if Ollama is reachable
 */
async function isOllamaAvailable() {
  try {
    await axios.get(`${OLLAMA_HOST}/api/tags`, { timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Generate text via Ollama chat API
 */
async function generate(prompt, model = DEFAULT_MODEL, options = {}) {
  const payload = {
    model,
    messages: [
      { role: "system", content: "You are a QA automation expert. Return ONLY valid JSON. No markdown. No explanation. No text before or after JSON." },
      { role: "user", content: prompt },
    ],
    stream: false,
    options: {
      temperature: parseFloat(process.env.AI_TEMPERATURE || "0.2"),
      top_p: parseFloat(process.env.AI_TOP_P || "0.9"),
      num_predict: parseInt(process.env.AI_MAX_TOKENS || "8192"),
      ...options,
    },
  };

  const res = await axios.post(`${OLLAMA_HOST}/api/chat`, payload, { timeout: TIMEOUT });
  return res.data.message?.content || "";
}

/**
 * Generate a single JSON object via Ollama (uses format:json for guaranteed output)
 */
async function generateJson(prompt, model = DEFAULT_MODEL) {
  const payload = {
    model,
    messages: [
      { role: "system", content: "You are a QA automation expert. Return ONLY valid JSON. No markdown. No explanation." },
      { role: "user", content: prompt },
    ],
    stream: false,
    format: "json",
    options: {
      temperature: 0.2,
      num_predict: 2048,
    },
  };

  const res = await axios.post(`${OLLAMA_HOST}/api/chat`, payload, { timeout: TIMEOUT });
  return res.data.message?.content || "{}";
}

/**
 * Stream generation via Ollama
 */
async function* generateStream(prompt, model = DEFAULT_MODEL) {
  const payload = {
    model,
    messages: [{ role: "user", content: prompt }],
    stream: true,
  };

  const res = await axios.post(`${OLLAMA_HOST}/api/chat`, payload, {
    timeout: TIMEOUT,
    responseType: "stream",
  });

  let buffer = "";
  for await (const chunk of res.data) {
    buffer += chunk.toString();
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const data = JSON.parse(line);
        if (data.message?.content) yield data.message.content;
      } catch {}
    }
  }
}

module.exports = { listModels, isOllamaAvailable, generate, generateJson, generateStream };
