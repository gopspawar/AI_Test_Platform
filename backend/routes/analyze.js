const express = require("express");
const router = express.Router();
const { scrapeWebsite } = require("../services/scraperService");

router.post("/", async (req, res) => {
  try {
    const { url, browser = "chromium" } = req.body;
    if (!url) return res.status(400).json({ error: "URL is required" });

    const summary = await scrapeWebsite(url, browser);
    res.json({ success: true, summary });
  } catch (err) {
    console.error("[analyze]", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
