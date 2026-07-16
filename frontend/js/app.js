/* ===== CORE APP ===== */
const App = {
  currentPage: "dashboard",
  state: {
    appSummary: null,
    testCases: [],
    lastRunResults: null,
    settings: {},
    currentModel: "llama3.2",
  },

  init() {
    this.bindNav();
    this.bindTheme();
    this.bindSidebar();
    this.checkOllamaStatus();
    this.loadSettings();
    setInterval(() => this.checkOllamaStatus(), 30000);

    // Socket.IO
    try {
      const socket = io();
      socket.on("step", (data) => Execution.onStep(data));
      socket.on("progress", (data) => Execution.onProgress(data));
      socket.on("healing", (data) => Execution.onHealing(data));
      socket.on("complete", (data) => Execution.onComplete(data));
      App.socket = socket;
    } catch {}
  },

  bindNav() {
    document.querySelectorAll(".nav-item").forEach((item) => {
      item.addEventListener("click", (e) => {
        e.preventDefault();
        this.navigate(item.dataset.page);
      });
    });
  },

  navigate(page) {
    document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
    document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));

    const navEl = document.querySelector(`[data-page="${page}"]`);
    const pageEl = document.getElementById(`page-${page}`);
    if (navEl) navEl.classList.add("active");
    if (pageEl) pageEl.classList.add("active");

    this.currentPage = page;
    document.getElementById("pageTitle").textContent = this.getPageTitle(page);

    // Lazy load
    if (page === "reports") Reports.load();
    if (page === "history") History.load();
    if (page === "dashboard") Dashboard.refresh();
    if (page === "settings") Settings.load();
  },

  getPageTitle(page) {
    const titles = {
      dashboard: "Dashboard",
      generate: "Generate Tests",
      execution: "Test Execution",
      reports: "Reports",
      history: "History",
      chat: "AI Chat",
      settings: "Settings",
    };
    return titles[page] || page;
  },

  bindTheme() {
    const btn = document.getElementById("themeToggle");
    const saved = localStorage.getItem("theme") || "dark";
    document.documentElement.setAttribute("data-theme", saved);
    btn.textContent = saved === "dark" ? "🌙" : "☀️";

    btn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
      btn.textContent = next === "dark" ? "🌙" : "☀️";
    });
  },

  bindSidebar() {
    document.getElementById("sidebarToggle").addEventListener("click", () => {
      document.getElementById("sidebar").classList.toggle("collapsed");
    });
  },

  async checkOllamaStatus() {
    const dot = document.getElementById("statusDot");
    const text = document.getElementById("statusText");
    try {
      const data = await API.getModels();
      dot.className = "status-dot " + (data.ollamaAvailable ? "online" : "offline");
      text.textContent = data.ollamaAvailable
        ? `${data.models.length} model(s)`
        : "Ollama offline";

      // Populate model selects with real available models
      if (data.ollamaAvailable && data.models.length > 0) {
        const names = data.models.map((m) => m.name);
        text.textContent = names.join(", ");
        ["modelSelect", "settingsModel"].forEach((id) => {
          const el = document.getElementById(id);
          if (!el) return;
          const current = el.value;
          el.innerHTML = names.map((n) => `<option value="${n}">${n}</option>`).join("");
          // Use saved model if available, else first in list
          el.value = names.includes(current) ? current : names[0];
        });
        // Update current model in state
        App.state.currentModel = document.getElementById("modelSelect")?.value || names[0];
      }
    } catch {
      dot.className = "status-dot offline";
      text.textContent = "Ollama offline";
    }
  },

  async loadSettings() {
    try {
      const s = await API.getSettings();
      App.state.settings = s;
      App.state.currentModel = s.model || "llama3.2";
    } catch {}
  },

  showLoading(title = "Processing...", sub = "Please wait") {
    document.getElementById("loadingTitle").textContent = title;
    document.getElementById("loadingSub").textContent = sub;
    document.getElementById("loadingOverlay").classList.remove("hidden");
  },

  hideLoading() {
    document.getElementById("loadingOverlay").classList.add("hidden");
  },

  toast(msg, type = "info", duration = 4000) {
    const container = document.getElementById("toastContainer");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add("removing");
      setTimeout(() => el.remove(), 300);
    }, duration);
  },

  setCurrentUrl(url) {
    const badge = document.getElementById("currentUrlBadge");
    const text = document.getElementById("currentUrlText");
    if (url) {
      text.textContent = url;
      badge.style.display = "flex";
    } else {
      badge.style.display = "none";
    }
  },
};

// Init on DOM ready
document.addEventListener("DOMContentLoaded", () => App.init());
