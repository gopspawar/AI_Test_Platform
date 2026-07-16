/* ===== AI CHAT PAGE ===== */
const Chat = {
  init() {
    document.getElementById("chatSendBtn").addEventListener("click", () => this.send());
    document.getElementById("chatInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); this.send(); }
    });
    document.querySelectorAll(".suggestion-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("chatInput").value = btn.dataset.msg;
        this.send();
      });
    });
  },

  async send() {
    const input = document.getElementById("chatInput");
    const msg = input.value.trim();
    if (!msg) return;

    input.value = "";
    this.addBubble(msg, "user");

    const context = {};
    if (App.state.lastRunResults) {
      context.lastRun = {
        summary: App.state.lastRunResults.summary,
        failures: (App.state.lastRunResults.results || [])
          .filter((r) => r.status === "failed")
          .map((r) => ({ id: r.testId, title: r.title, error: r.error })),
      };
    }
    if (App.state.appSummary) {
      context.app = { url: App.state.appSummary.url, title: App.state.appSummary.title };
    }

    const thinkingId = "thinking-" + Date.now();
    this.addBubble("...", "ai", thinkingId);

    try {
      const model = App.state.currentModel || "llama3.2";
      const data = await API.chat(msg, model, context);
      document.getElementById(thinkingId)?.remove();
      this.addBubble(data.reply, "ai");
    } catch (err) {
      document.getElementById(thinkingId)?.remove();
      this.addBubble("Sorry, I couldn't process that: " + err.message, "ai");
    }
  },

  addBubble(text, role, id = null) {
    const messages = document.getElementById("chatMessages");
    const div = document.createElement("div");
    div.className = `chat-bubble ${role}`;
    if (id) div.id = id;

    div.innerHTML = `
      <div class="bubble-icon">${role === "ai" ? "🤖" : "👤"}</div>
      <div class="bubble-content">${text}</div>`;

    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
  },
};

document.addEventListener("DOMContentLoaded", () => Chat.init());
