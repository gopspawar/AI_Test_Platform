const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");

const SETTINGS_FILE = path.join(__dirname, "../../history/settings.json");

function loadSettings() {
  if (!fs.existsSync(SETTINGS_FILE)) {
    return {
      model: process.env.OLLAMA_DEFAULT_MODEL || "llama3.2",
      temperature: 0.3,
      topP: 0.9,
      timeout: 30000,
      retries: 2,
      browser: "chromium",
      headless: true,
      maxTests: 10,
      ollamaHost: process.env.OLLAMA_HOST || "http://127.0.0.1:11434",
    };
  }
  return JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf-8"));
}

router.get("/", (req, res) => {
  res.json(loadSettings());
});

router.post("/", (req, res) => {
  const settings = { ...loadSettings(), ...req.body };
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));
  res.json({ success: true, settings });
});

module.exports = router;
