/* ===== REPORTS PAGE ===== */
const Reports = {
  async load() {
    try {
      const data = await API.getReports();
      this.render(data.reports || []);
    } catch (err) {
      App.toast("Failed to load reports: " + err.message, "error");
    }
  },

  render(reports) {
    const list = document.getElementById("reportsList");
    if (reports.length === 0) {
      list.innerHTML = `<div class="empty-state">No reports yet. Run some tests first!</div>`;
      return;
    }
    list.innerHTML = reports.map((r) => `
      <div class="report-item">
        <div class="report-item-left">
          <div class="report-item-name">📄 ${r.filename}</div>
          <div class="report-item-meta">
            ${new Date(r.created).toLocaleString()} &nbsp;|&nbsp; ${Math.round(r.size / 1024)} KB
          </div>
        </div>
        <div class="report-actions">
          <a href="/reports/${r.filename}" target="_blank" class="btn btn-sm btn-primary">View</a>
          <button class="btn btn-sm btn-outline" onclick="Reports.download('${r.filename}')">⬇ Download</button>
          <button class="btn btn-sm btn-danger" onclick="Reports.delete('${r.filename}')">🗑</button>
        </div>
      </div>`).join("");
  },

  download(filename) {
    const a = document.createElement("a");
    a.href = `/reports/${filename}`;
    a.download = filename;
    a.click();
  },

  async delete(filename) {
    if (!confirm(`Delete report ${filename}?`)) return;
    try {
      await API.deleteReport(filename);
      App.toast("Report deleted", "success");
      this.load();
    } catch (err) {
      App.toast("Delete failed: " + err.message, "error");
    }
  },
};
