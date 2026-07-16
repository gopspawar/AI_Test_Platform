const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const REPORTS_DIR = process.env.REPORTS_DIR || path.join(__dirname, "../../reports");
if (!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, { recursive: true });

/**
 * Generate HTML report
 */
function generateHtmlReport(runData) {
  const { appUrl, startedAt, finishedAt, llmModel, llmSource, testCases, summary, appTitle } = runData;
  const id = uuidv4();
  const passed = summary.passed;
  const failed = summary.failed;
  const total = summary.total;
  const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
  const health = passRate >= 90 ? "Excellent" : passRate >= 70 ? "Good" : passRate >= 50 ? "Fair" : "Poor";
  const healthColor = passRate >= 90 ? "#22c55e" : passRate >= 70 ? "#3b82f6" : passRate >= 50 ? "#f59e0b" : "#ef4444";

  const testRows = testCases.map((tc) => {
    const icon = tc.status === "passed" ? "✅" : tc.status === "healed" ? "🔧" : "❌";
    const statusClass = tc.status === "passed" ? "status-pass" : tc.status === "healed" ? "status-heal" : "status-fail";
    const screenshot = tc.screenshotBase64
      ? `<img src="data:image/png;base64,${tc.screenshotBase64}" class="screenshot" alt="screenshot"/>`
      : "";
    const steps = (tc.steps || []).map((s) => {
      const st = typeof s === "string" ? s : s.text;
      const ss = typeof s === "object" ? s.status : "passed";
      return `<li class="step-${ss}">${st}</li>`;
    }).join("");

    return `
    <div class="test-card ${statusClass}">
      <div class="test-header">
        <span class="test-icon">${icon}</span>
        <span class="test-title">${tc.testId || tc.id || ""} — ${tc.title}</span>
        <span class="test-duration">${tc.duration || 0}ms</span>
      </div>
      ${tc.error ? `<div class="test-error">❌ ${tc.error}</div>` : ""}
      <ul class="step-list">${steps}</ul>
      ${screenshot}
    </div>`;
  }).join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>AI Test Report — ${appTitle || appUrl}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', sans-serif; background: #0f172a; color: #e2e8f0; }
  .header { background: linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%); padding: 2rem; border-bottom: 1px solid #334155; }
  .header h1 { font-size: 1.8rem; color: #60a5fa; }
  .header .meta { color: #94a3b8; margin-top: 0.5rem; font-size: 0.9rem; }
  .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1rem; padding: 2rem; }
  .card { background: #1e293b; border-radius: 12px; padding: 1.5rem; text-align: center; border: 1px solid #334155; }
  .card .num { font-size: 2.5rem; font-weight: 700; }
  .card .label { color: #94a3b8; font-size: 0.85rem; margin-top: 0.3rem; }
  .pass .num { color: #22c55e; } .fail .num { color: #ef4444; }
  .total .num { color: #60a5fa; } .rate .num { color: #f59e0b; }
  .health-badge { display: inline-block; padding: 0.3rem 1rem; border-radius: 20px; font-weight: 700; background: ${healthColor}22; color: ${healthColor}; border: 1px solid ${healthColor}; }
  .tests { padding: 0 2rem 2rem; }
  .tests h2 { margin-bottom: 1rem; color: #93c5fd; }
  .test-card { background: #1e293b; border-radius: 10px; padding: 1.2rem; margin-bottom: 1rem; border-left: 4px solid #334155; }
  .status-pass { border-left-color: #22c55e; } .status-fail { border-left-color: #ef4444; } .status-heal { border-left-color: #f59e0b; }
  .test-header { display: flex; align-items: center; gap: 0.75rem; }
  .test-title { font-weight: 600; flex: 1; }
  .test-duration { color: #64748b; font-size: 0.8rem; }
  .test-error { color: #fca5a5; background: #450a0a; border-radius: 6px; padding: 0.5rem; margin-top: 0.5rem; font-size: 0.85rem; }
  .step-list { margin-top: 0.75rem; padding-left: 1.5rem; color: #94a3b8; font-size: 0.85rem; }
  .step-list li { margin: 0.2rem 0; }
  .step-passed { color: #86efac; } .step-failed { color: #fca5a5; } .step-healed { color: #fde68a; }
  .screenshot { max-width: 100%; border-radius: 8px; margin-top: 0.75rem; border: 1px solid #334155; }
  .footer { text-align: center; padding: 2rem; color: #475569; font-size: 0.8rem; }
</style>
</head>
<body>
<div class="header">
  <h1>🤖 AI Test Automation Report</h1>
  <div class="meta">
    <strong>URL:</strong> ${appUrl} &nbsp;|&nbsp;
    <strong>Model:</strong> ${llmModel} (${llmSource}) &nbsp;|&nbsp;
    <strong>Started:</strong> ${new Date(startedAt).toLocaleString()} &nbsp;|&nbsp;
    <strong>Duration:</strong> ${summary.durationMs}ms &nbsp;|&nbsp;
    <span class="health-badge">Overall Health: ${health}</span>
  </div>
</div>
<div class="summary">
  <div class="card total"><div class="num">${total}</div><div class="label">Total Tests</div></div>
  <div class="card pass"><div class="num">${passed}</div><div class="label">Passed</div></div>
  <div class="card fail"><div class="num">${failed}</div><div class="label">Failed</div></div>
  <div class="card rate"><div class="num">${passRate}%</div><div class="label">Pass Rate</div></div>
</div>
<div class="tests">
  <h2>Test Results</h2>
  ${testRows}
</div>
<div class="footer">Generated by AI Test Automation Platform &nbsp;|&nbsp; ${new Date().toLocaleString()}</div>
</body>
</html>`;

  const filename = `report-${Date.now()}.html`;
  const filepath = path.join(REPORTS_DIR, filename);
  fs.writeFileSync(filepath, html, "utf-8");
  return { filename, filepath, id };
}

/**
 * Generate JSON report
 */
function generateJsonReport(runData) {
  const filename = `report-${Date.now()}.json`;
  const filepath = path.join(REPORTS_DIR, filename);
  fs.writeFileSync(filepath, JSON.stringify(runData, null, 2), "utf-8");
  return { filename, filepath };
}

/**
 * List all reports
 */
function listReports() {
  return fs.readdirSync(REPORTS_DIR)
    .filter((f) => f.startsWith("report-"))
    .map((f) => {
      const stat = fs.statSync(path.join(REPORTS_DIR, f));
      return { filename: f, size: stat.size, created: stat.mtime };
    })
    .sort((a, b) => b.created - a.created);
}

module.exports = { generateHtmlReport, generateJsonReport, listReports };
