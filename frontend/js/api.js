/* ===== API CLIENT ===== */
const API = {
  base: "/api",

  async request(method, path, body = null) {
    const opts = {
      method,
      headers: { "Content-Type": "application/json" },
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(this.base + path, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  },

  get: (path) => API.request("GET", path),
  post: (path, body) => API.request("POST", path, body),
  delete: (path) => API.request("DELETE", path),

  analyze: (url, browser) => API.post("/analyze", { url, browser }),
  generateTests: (appSummary, model, count) => API.post("/testcases/generate", { appSummary, model, count }),
  generateCode: (testCase, appSummary, model) => API.post("/testcases/code", { testCase, appSummary, model }),
  execute: (testCases, appUrl, appSummary, model, options) =>
    API.post("/execute", { testCases, appUrl, appSummary, model, options }),
  getReports: () => API.get("/reports"),
  deleteReport: (filename) => API.delete(`/reports/${filename}`),
  getHistory: () => API.get("/history"),
  getHistoryRun: (id) => API.get(`/history/${id}`),
  deleteHistoryRun: (id) => API.delete(`/history/${id}`),
  getSettings: () => API.get("/settings"),
  saveSettings: (settings) => API.post("/settings", settings),
  getModels: () => API.get("/models"),
  chat: (message, model, context) => API.post("/chat", { message, model, context }),
  exportRun: (runId) => API.post("/export", { runId }),
};
