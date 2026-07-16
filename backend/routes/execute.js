const express = require("express");
const router = express.Router();
const { executeTestSuite } = require("../services/executorService");
const { generateHtmlReport, generateJsonReport } = require("../services/reportService");
const { saveRun } = require("../services/historyService");

router.post("/", async (req, res) => {
  try {
    const { testCases, appUrl, appSummary, model = "fallback", options = {} } = req.body;
    if (!testCases || !appUrl) return res.status(400).json({ error: "testCases and appUrl are required" });
    if (!Array.isArray(testCases) || testCases.length === 0)
      return res.status(400).json({ error: "testCases must be a non-empty array" });

    // Merge server settings with request options
    const fs = require("fs"), path = require("path");
    const settingsFile = path.join(__dirname, "../../history/settings.json");
    let savedSettings = {};
    try { savedSettings = JSON.parse(fs.readFileSync(settingsFile, "utf-8")); } catch {}
    const mergedOptions = {
      browserType: options.browserType || savedSettings.browser || "chromium",
      headless: options.headless !== undefined ? options.headless : savedSettings.headless !== false,
      timeout: options.timeout || savedSettings.timeout || 30000,
      retries: options.retries || savedSettings.retries || 2,
    };

    const io = req.app.get("io");
    const emitFn = io ? (event, data) => io.emit(event, data) : null;

    const startedAt = new Date().toISOString();
    const results = await executeTestSuite(testCases, appUrl, mergedOptions, emitFn);
    const finishedAt = new Date().toISOString();

    const passed = results.filter((r) => r.status === "passed" || r.status === "healed").length;
    const failed = results.length - passed;
    const durationMs = new Date(finishedAt) - new Date(startedAt);

    const runData = {
      appUrl,
      appTitle: appSummary?.title || appUrl,
      startedAt,
      finishedAt,
      llmModel: model,
      llmSource: "ai",
      testCases: results,
      summary: { total: results.length, passed, failed, durationMs },
    };

    const htmlReport = generateHtmlReport(runData);
    const jsonReport = generateJsonReport(runData);
    const saved = saveRun({ ...runData, htmlReport: htmlReport.filename, jsonReport: jsonReport.filename });

    if (io) io.emit("complete", { runId: saved.id, summary: runData.summary });

    res.json({
      success: true,
      runId: saved.id,
      results,
      summary: runData.summary,
      reports: { html: htmlReport.filename, json: jsonReport.filename },
    });
  } catch (err) {
    console.error("[execute]", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
