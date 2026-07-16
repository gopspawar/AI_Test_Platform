/* ===== HISTORY PAGE ===== */
const History = {
  async load() {
    try {
      const data = await API.getHistory();
      this.render(data.runs || []);
    } catch (err) {
      App.toast("Failed to load history: " + err.message, "error");
    }
  },

  render(runs) {
    const list = document.getElementById("historyList");
    if (runs.length === 0) {
      list.innerHTML = `<div class="empty-state">No history yet.</div>`;
      return;
    }
    list.innerHTML = runs.map((r) => {
      const rate = r.summary?.total > 0
        ? Math.round((r.summary.passed / r.summary.total) * 100) : 0;
      const healthColor = rate >= 90 ? "var(--success)" : rate >= 50 ? "var(--warning)" : "var(--danger)";
      return `
        <div class="history-item">
          <div class="history-item-main">
            <div class="history-url">🌐 ${r.appTitle || r.appUrl}</div>
            <div class="history-meta">
              ${new Date(r.savedAt).toLocaleString()} &nbsp;|&nbsp; 
              Model: ${r.llmModel || "—"} (${r.llmSource || "—"})
            </div>
            <div class="history-summary">
              <span style="color:var(--success)">✅ ${r.summary?.passed || 0} passed</span>
              <span style="color:var(--danger)">❌ ${r.summary?.failed || 0} failed</span>
              <span style="color:var(--text3)">Total: ${r.summary?.total || 0}</span>
              <span style="color:${healthColor};font-weight:700">${rate}% pass rate</span>
            </div>
          </div>
          <div class="history-actions">
            <button class="btn btn-sm btn-outline" onclick="History.viewRun('${r.id}')">👁 View</button>
            <button class="btn btn-sm btn-primary" onclick="History.rerun('${r.id}')">🔄 Rerun</button>
            <button class="btn btn-sm btn-outline" onclick="History.exportRun('${r.id}')">📦 Export</button>
            <button class="btn btn-sm btn-danger" onclick="History.deleteRun('${r.id}')">🗑</button>
          </div>
        </div>`;
    }).join("");
  },

  async viewRun(id) {
    try {
      const data = await API.getHistoryRun(id);
      const run = data.run;
      if (run.htmlReport) {
        window.open(`/reports/${run.htmlReport}`, "_blank");
      } else {
        App.toast("No report found for this run", "error");
      }
    } catch (err) {
      App.toast("Failed to load run: " + err.message, "error");
    }
  },

  async rerun(id) {
    try {
      const data = await API.getHistoryRun(id);
      const run = data.run;
      App.state.appSummary = { url: run.appUrl, title: run.appTitle };
      App.state.testCases = run.testCases;
      App.navigate("execution");
      await Execution.run(run.testCases, { url: run.appUrl, title: run.appTitle });
    } catch (err) {
      App.toast("Rerun failed: " + err.message, "error");
    }
  },

  async exportRun(id) {
    App.showLoading("📦 Creating export...", "Packaging Playwright project");
    try {
      const data = await API.exportRun(id);
      App.toast("Export ready!", "success");
      window.open(data.downloadUrl, "_blank");
    } catch (err) {
      App.toast("Export failed: " + err.message, "error");
    } finally {
      App.hideLoading();
    }
  },

  async deleteRun(id) {
    if (!confirm("Delete this history entry?")) return;
    try {
      await API.deleteHistoryRun(id);
      App.toast("Deleted", "success");
      this.load();
      Dashboard.refresh();
    } catch (err) {
      App.toast("Delete failed: " + err.message, "error");
    }
  },
};
