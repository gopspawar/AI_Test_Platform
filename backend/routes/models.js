const express = require("express");
const router = express.Router();
const { listModels, isOllamaAvailable } = require("../services/ollamaService");

router.get("/", async (req, res) => {
  try {
    const available = await isOllamaAvailable();
    const models = available ? await listModels() : [];
    res.json({
      ollamaAvailable: available,
      models: models.map((m) => ({ name: m.name, size: m.size, modified: m.modified_at })),
      suggested: ["llama3.2", "qwen2.5-coder", "deepseek-coder", "mistral", "codellama"],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
