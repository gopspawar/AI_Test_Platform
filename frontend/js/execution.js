/* ===== EXECUTION PAGE ===== */
const Execution = {
  running: false,
  logs: [],

  async run(testCases, appSummary) {
    if (this.running) { App.toast("Execution already in progress", "error"); return; }
    this.running = true;
    this.logs = [];
    this.reset(testCases.length);

    const settings = App.state.settings;
    const options = {
      browserType: settings.browser || "chromium",
      headless: settings.headless !== false,
      timeout: settings.timeout || 30000,
      retries: settings.retries || 2,
    };

    try {
      this.log("🚀 Starting execution of " + testCases.length + " test(s)...", "step");
      App.showLoading("▶️ Executing tests...", `Running ${testCases.length} test cases with Playwright`);

      const data = await API.execute(
        testCases,
        appSummary.url,
        appSummary,
        App.state.currentModel || "fallback",
        options
      );

      App.hideLoading();
      this.renderResults(data.results);
      App.state.lastRunResults = data;

      const { passed, failed, total } = data.summary;
      App.toast(`✅ Execution complete: ${passed}/${total} passed`, passed === total ? "success" : "error");
      Dashboard.refresh();

      if (data.reports?.html) {
        this.log(`📄 Report: /reports/${data.reports.html}`, "pass");
      }
    } catch (err) {
      App.hideLoading();
      App.toast("Execution failed: " + err.message, "error");
      this.log("❌ " + err.message, "fail");
    } finally {
      this.running = false;
    }
  },

  reset(total) {
    document.getElementById("execProgressBar").style.width = "0%";
    document.getElementById("execCurrent").textContent = "0";
    document.getElementById("execTotal").textContent = total;
    document.getElementById("execLog").innerHTML = "";
    document.getElementById("execResults").innerHTML = "";
    document.getElementById("execScreenshot").innerHTML = `<div class="screenshot-placeholder">Screenshots will appear here</div>`;
    this.logs = [];
  },

  log(msg, type = "") {
    const log = document.getElementById("execLog");
    const line = document.createElement("div");
    line.className = `log-line log-new ${type ? "log-" + type : ""}`;
    line.textContent = msg;
    log.appendChild(line);
    log.scrollTop = log.scrollHeight;
    this.logs.push(msg);
  },

  onStep(data) {
    this.log(`[${data.testId || ""}] ${data.step}`, "step");
  },

  onProgress(data) {
    const pct = Math.round((data.current / data.total) * 100);
    document.getElementById("execProgressBar").style.width = pct + "%";
    document.getElementById("execCurrent").textContent = data.current;
    this.log(`[${data.current}/${data.total}] Running: ${data.testId}`, "step");
  },

  onHealing(data) {
    this.log(`🔧 Self-healing: ${data.step}`, "heal");
  },

  onComplete(data) {
    const { passed, failed, total } = data.summary || {};
    this.log(`✅ Complete: ${passed}/${total} passed`, "pass");
    document.getElementById("execProgressBar").style.width = "100%";
  },

  renderResults(results) {
    const container = document.getElementById("execResults");
    container.innerHTML = results.map((r) => {
      const icon = r.status === "passed" ? "✅" : r.status === "healed" ? "🔧" : "❌";
      return `
        <div class="exec-result-item" onclick="Execution.showScreenshot('${r.screenshotBase64 || ""}')">
          <span class="exec-result-icon">${icon}</span>
          <span class="exec-result-title">${r.testId || ""} — ${r.title || ""}</span>
          <span class="exec-result-duration">${r.duration || 0}ms</span>
        </div>`;
    }).join("");

    // Show last screenshot
    const last = results[results.length - 1];
    if (last?.screenshotBase64) this.showScreenshot(last.screenshotBase64);

    // Log each result
    results.forEach((r) => {
      const icon = r.status === "passed" ? "✅" : r.status === "healed" ? "🔧" : "❌";
      this.log(`${icon} ${r.testId} — ${r.title} (${r.duration || 0}ms)`, r.status === "passed" || r.status === "healed" ? "pass" : "fail");
      if (r.error) this.log(`   Error: ${r.error}`, "fail");
    });
  },

  showScreenshot(base64) {
    if (!base64) return;
    document.getElementById("execScreenshot").innerHTML =
      `<img src="data:image/png;base64,${base64}" alt="Screenshot"/>`;
  },
};
