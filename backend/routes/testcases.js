const express = require("express");
const router = express.Router();
const { generateTestCases, generatePlaywrightCode } = require("../services/testGeneratorService");

router.post("/generate", async (req, res) => {
  try {
    const { appSummary, model, count = 10 } = req.body;
    if (!appSummary) return res.status(400).json({ error: "appSummary is required" });

    const result = await generateTestCases(appSummary, model, count);
    res.json({ success: true, ...result });
  } catch (err) {
    console.error("[testcases/generate]", err.message);
    res.status(500).json({ error: err.message });
  }
});

router.post("/code", async (req, res) => {
  try {
    const { testCase, appSummary, model } = req.body;
    if (!testCase || !appSummary) return res.status(400).json({ error: "testCase and appSummary are required" });

    const code = await generatePlaywrightCode(testCase, appSummary, model);
    res.json({ success: true, code });
  } catch (err) {
    console.error("[testcases/code]", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
