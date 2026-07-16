/* ===== DASHBOARD ===== */
const Dashboard = {
  async refresh() {
    try {
      const data = await API.getHistory();
      const runs = data.runs || [];

      if (runs.length > 0) {
        const totals = runs.reduce((acc, r) => {
          acc.total += r.summary?.total || 0;
          acc.passed += r.summary?.passed || 0;
          acc.failed += r.summary?.failed || 0;
          return acc;
        }, { total: 0, passed: 0, failed: 0 });

        const rate = totals.total > 0 ? Math.round((totals.passed / totals.total) * 100) : 0;
        document.getElementById("statTotalNum").textContent = totals.total;
        document.getElementById("statPassedNum").textContent = totals.passed;
        document.getElementById("statFailedNum").textContent = totals.failed;
        document.getElementById("statRateNum").textContent = rate + "%";
      } else {
        ["statTotalNum", "statPassedNum", "statFailedNum", "statRateNum"].forEach((id) => {
          document.getElementById(id).textContent = "0";
        });
        document.getElementById("statRateNum").textContent = "—";
      }

      this.renderRecentRuns(runs.slice(0, 5));
    } catch {}
  },

  renderRecentRuns(runs) {
    const list = document.getElementById("recentRunsList");
    if (runs.length === 0) {
      list.innerHTML = `<div class="empty-state">No runs yet. Start by entering a URL above.</div>`;
      return;
    }
    list.innerHTML = runs.map((r) => {
      const rate = r.summary?.total > 0
        ? Math.round((r.summary.passed / r.summary.total) * 100) : 0;
      const badgeClass = rate === 100 ? "pass" : rate >= 50 ? "" : "fail";
      return `
        <div class="run-item" onclick="History.viewRun('${r.id}')">
          <div class="run-item-left">
            <div class="run-item-url">${r.appTitle || r.appUrl}</div>
            <div class="run-item-meta">${new Date(r.savedAt).toLocaleString()} &nbsp;|&nbsp; ${r.llmModel || "—"}</div>
          </div>
          <span class="run-badge ${badgeClass}">${r.summary?.passed || 0}/${r.summary?.total || 0} passed</span>
        </div>`;
    }).join("");
  },
};

document.addEventListener("DOMContentLoaded", () => Dashboard.refresh());
