/* ===== SETTINGS PAGE ===== */
const Settings = {
  async load() {
    try {
      const s = await API.getSettings();
      document.getElementById("settingsModel").value = s.model || "llama3.2";
      document.getElementById("settingsTemp").value = s.temperature || 0.3;
      document.getElementById("tempVal").textContent = s.temperature || 0.3;
      document.getElementById("settingsOllamaHost").value = s.ollamaHost || "http://127.0.0.1:11434";
      document.getElementById("settingsBrowser").value = s.browser || "chromium";
      document.getElementById("settingsHeadless").checked = s.headless !== false;
      document.getElementById("settingsTimeout").value = s.timeout || 30000;
      document.getElementById("settingsRetries").value = s.retries || 2;
      document.getElementById("settingsMaxTests").value = s.maxTests || 10;
    } catch {}
  },

  init() {
    document.getElementById("settingsTemp").addEventListener("input", (e) => {
      document.getElementById("tempVal").textContent = e.target.value;
    });

    document.getElementById("saveSettingsBtn").addEventListener("click", async () => {
      const settings = {
        model: document.getElementById("settingsModel").value,
        temperature: parseFloat(document.getElementById("settingsTemp").value),
        ollamaHost: document.getElementById("settingsOllamaHost").value,
        browser: document.getElementById("settingsBrowser").value,
        headless: document.getElementById("settingsHeadless").checked,
        timeout: parseInt(document.getElementById("settingsTimeout").value),
        retries: parseInt(document.getElementById("settingsRetries").value),
        maxTests: parseInt(document.getElementById("settingsMaxTests").value),
      };

      try {
        await API.saveSettings(settings);
        App.state.settings = settings;
        App.state.currentModel = settings.model;
        document.getElementById("settingsSaved").classList.remove("hidden");
        setTimeout(() => document.getElementById("settingsSaved").classList.add("hidden"), 3000);
        App.toast("Settings saved!", "success");
      } catch (err) {
        App.toast("Save failed: " + err.message, "error");
      }
    });
  },
};

document.addEventListener("DOMContentLoaded", () => Settings.init());
