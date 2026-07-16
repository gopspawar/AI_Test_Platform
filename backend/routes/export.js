const express = require("express");
const router = express.Router();
const archiver = require("archiver");
const path = require("path");
const fs = require("fs");
const { getRun } = require("../services/historyService");

const EXPORTS_DIR = process.env.EXPORTS_DIR || path.join(__dirname, "../../exports");
const REPORTS_DIR = process.env.REPORTS_DIR || path.join(__dirname, "../../reports");

router.post("/", async (req, res) => {
  try {
    const { runId } = req.body;
    if (!runId) return res.status(400).json({ error: "runId is required" });

    const run = getRun(runId);
    if (!run) return res.status(404).json({ error: "Run not found" });

    if (!fs.existsSync(EXPORTS_DIR)) fs.mkdirSync(EXPORTS_DIR, { recursive: true });
    const zipName = `playwright-export-${runId.slice(0, 8)}.zip`;
    const zipPath = path.join(EXPORTS_DIR, zipName);

    const output = fs.createWriteStream(zipPath);
    const archive = archiver("zip", { zlib: { level: 9 } });
    archive.pipe(output);

    // package.json
    archive.append(JSON.stringify({
      name: "ai-generated-tests",
      version: "1.0.0",
      scripts: { test: "npx playwright test" },
      devDependencies: { "@playwright/test": "^1.47.0" },
    }, null, 2), { name: "package.json" });

    // playwright.config.js
    archive.append(`const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './tests',
  timeout: 30000,
  retries: 2,
  use: { baseURL: '${run.appUrl}', screenshot: 'only-on-failure', trace: 'on-first-retry' },
});`, { name: "playwright.config.js" });

    // Test files
    const tests = run.testCases || [];
    const testCode = tests.map((tc) => {
      const code = tc.playwrightCode || `const { test, expect } = require('@playwright/test');
test('${(tc.title || "").replace(/'/g, "\\'")}', async ({ page }) => {
  await page.goto('${run.appUrl}');
  // Steps: ${(tc.steps || []).join("; ")}
  // Expected: ${tc.expectedResult || ""}
});`;
      return code;
    }).join("\n\n");

    archive.append(testCode, { name: "tests/generated.spec.js" });

    // README
    archive.append(`# AI Generated Playwright Tests

## Website: ${run.appUrl}
## Generated: ${run.savedAt}
## Tests: ${tests.length}

## Install
\`\`\`
npm install
npx playwright install chromium
\`\`\`

## Run
\`\`\`
npm test
\`\`\`
`, { name: "README.md" });

    // Report
    if (run.htmlReport) {
      const reportPath = path.join(REPORTS_DIR, run.htmlReport);
      if (fs.existsSync(reportPath)) archive.file(reportPath, { name: `reports/${run.htmlReport}` });
    }

    await new Promise((resolve, reject) => {
      output.on("close", resolve);
      archive.on("error", reject);
      archive.finalize();
    });

    res.json({ success: true, zipName, downloadUrl: `/exports/${zipName}` });
  } catch (err) {
    console.error("[export]", err.message);
    res.status(500).json({ error: err.message });
  }
});

router.use("/download", express.static(EXPORTS_DIR));

module.exports = router;
