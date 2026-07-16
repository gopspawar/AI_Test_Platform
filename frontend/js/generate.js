/* ===== GENERATE PAGE ===== */
const Generate = {
  appSummary: null,
  testCases: [],
  selectedIds: new Set(),

  init() {
    document.getElementById("analyzeBtn").addEventListener("click", () => this.analyze());
    document.getElementById("analyzeUrl").addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.analyze();
    });
    document.getElementById("generateTestsBtn").addEventListener("click", () => this.generateTests());
    document.getElementById("runSelectedBtn").addEventListener("click", () => this.runSelected());
    document.getElementById("selectAllTests").addEventListener("click", () => this.selectAll(true));
    document.getElementById("deselectAllTests").addEventListener("click", () => this.selectAll(false));

    // Quick start from dashboard
    document.getElementById("quickStartBtn").addEventListener("click", () => {
      const url = document.getElementById("quickUrl").value.trim();
      if (!url) { App.toast("Please enter a URL", "error"); return; }
      document.getElementById("analyzeUrl").value = url;
      App.navigate("generate");
      setTimeout(() => this.analyze(), 200);
    });

    document.querySelectorAll(".example-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("quickUrl").value = btn.dataset.url;
      });
    });
  },

  async analyze() {
    let url = document.getElementById("analyzeUrl").value.trim();
    if (!url) { App.toast("Please enter a website URL", "error"); return; }
    // Auto-add https:// if missing
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    document.getElementById("analyzeUrl").value = url;

    const browser = document.getElementById("analyzerBrowser").value;
    App.showLoading("🔍 Analyzing website...", "Opening browser and extracting page structure");

    try {
      const data = await API.analyze(url, browser);
      this.appSummary = data.summary;
      App.state.appSummary = data.summary;
      App.setCurrentUrl(url);
      this.renderAppSummary(data.summary);
      App.toast("Website analyzed successfully!", "success");
    } catch (err) {
      App.toast("Analysis failed: " + err.message, "error");
    } finally {
      App.hideLoading();
    }
  },

  renderAppSummary(summary) {
    const grid = document.getElementById("appSummaryGrid");
    const features = Object.entries(summary.features || {})
      .filter(([, v]) => v)
      .map(([k]) => k.replace("has", ""));

    grid.innerHTML = `
      <div class="summary-item">
        <div class="summary-item-label">Title</div>
        <div class="summary-item-value">${summary.title || "—"}</div>
      </div>
      <div class="summary-item">
        <div class="summary-item-label">Total Elements</div>
        <div class="summary-item-value">${summary.totalElements || "—"}</div>
      </div>
      <div class="summary-item">
        <div class="summary-item-label">Navigation Links</div>
        <div class="summary-item-value">${summary.navLinks?.length || 0}</div>
      </div>
      <div class="summary-item">
        <div class="summary-item-label">Forms</div>
        <div class="summary-item-value">${summary.forms?.length || 0}</div>
      </div>
      <div class="summary-item">
        <div class="summary-item-label">Buttons</div>
        <div class="summary-item-value">${summary.buttons?.length || 0}</div>
      </div>
      <div class="summary-item">
        <div class="summary-item-label">Detected Features</div>
        <div class="feature-pills">
          ${features.length > 0 ? features.map((f) => `<span class="feature-pill">${f}</span>`).join("") : "<span style='color:var(--text3)'>None detected</span>"}
        </div>
      </div>
    `;

    if (summary.screenshotBase64) {
      document.getElementById("screenshotPreview").innerHTML =
        `<img src="data:image/png;base64,${summary.screenshotBase64}" alt="Website screenshot"/>`;
    }

    document.getElementById("step2").classList.remove("hidden");
    document.getElementById("step2").scrollIntoView({ behavior: "smooth" });
  },

  async generateTests() {
    if (!this.appSummary) { App.toast("Analyze a website first", "error"); return; }

    const model = document.getElementById("modelSelect").value;
    const count = parseInt(document.getElementById("testCount").value) || 10;
    App.state.currentModel = model;
    App.showLoading("🤖 Generating test cases...", `Using ${model} — may take 30-60 seconds`);

    try {
      const data = await API.generateTests(this.appSummary, model, count);
      this.testCases = data.testCases;
      App.state.testCases = data.testCases;
      App.state.currentModel = model;

      document.getElementById("testCaseSourceLabel").textContent =
        `${data.testCases.length} test cases generated via ${data.source === "llm" ? "🤖 AI (" + model + ")" : "📋 Rule-based engine"}`;

      this.renderTestCases(data.testCases);
      App.toast(`Generated ${data.testCases.length} test cases!`, "success");
    } catch (err) {
      App.toast("Generation failed: " + err.message, "error");
    } finally {
      App.hideLoading();
    }
  },

  renderTestCases(testCases) {
    // Category filter pills
    const categories = [...new Set(testCases.map((tc) => tc.category).filter(Boolean))];
    const filterEl = document.getElementById("categoryFilter");
    filterEl.innerHTML = `<button class="filter-pill active" data-cat="All">All</button>` +
      categories.map((c) => `<button class="filter-pill" data-cat="${c}">${c}</button>`).join("");

    filterEl.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        filterEl.querySelectorAll(".filter-pill").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        this.filterTestCases(pill.dataset.cat);
      });
    });

    this.renderTestCaseList(testCases);
    this.selectAll(true);

    document.getElementById("step3").classList.remove("hidden");
    document.getElementById("step3").scrollIntoView({ behavior: "smooth" });
  },

  renderTestCaseList(testCases) {
    const list = document.getElementById("testCasesList");
    list.innerHTML = testCases.map((tc) => {
      const priorityClass = (tc.priority || "").toLowerCase() === "high" ? "badge-high"
        : (tc.priority || "").toLowerCase() === "medium" ? "badge-medium" : "badge-low";

      const steps = (tc.steps || []).map((s) => `<li>${s}</li>`).join("");
      const tags = (tc.tags || []).map((t) => `<span class="badge" style="background:var(--bg);border:1px solid var(--border);color:var(--text2)">#${t}</span>`).join("");

      return `
        <div class="tc-card" id="tc-${tc.id}" data-id="${tc.id}" data-category="${tc.category || ""}">
          <div class="tc-header" onclick="Generate.toggleExpand('${tc.id}')">
            <input type="checkbox" class="tc-checkbox" id="chk-${tc.id}" checked onclick="event.stopPropagation(); Generate.toggleSelect('${tc.id}')"/>
            <span class="tc-id">${tc.id}</span>
            <span class="tc-title">${tc.title}</span>
            <div class="tc-badges">
              <span class="badge ${priorityClass}">${tc.priority || "Medium"}</span>
              <span class="badge badge-category">${tc.category || "Functional"}</span>
              ${tc.automationCandidate ? '<span class="badge" style="background:rgba(6,182,212,0.15);color:var(--info)">🤖 Auto</span>' : ""}
            </div>
          </div>
          <div class="tc-body">
            <div class="tc-description">${tc.description || ""}</div>
            ${tc.preconditions?.length ? `<div style="color:var(--text3);font-size:0.8rem;margin-bottom:0.5rem">Preconditions: ${tc.preconditions.join("; ")}</div>` : ""}
            <ul class="tc-steps">${steps}</ul>
            ${tc.expectedResult ? `<div class="tc-expected">✅ Expected: ${tc.expectedResult}</div>` : ""}
            ${tc.risk ? `<div style="color:var(--warning);font-size:0.8rem;margin-top:0.5rem">⚠️ Risk: ${tc.risk}</div>` : ""}
            <div style="margin-top:0.75rem">${tags}</div>
            <button class="btn btn-sm btn-outline tc-code-btn" onclick="Generate.viewCode('${tc.id}')">📝 View Playwright Code</button>
          </div>
        </div>`;
    }).join("");

    this.selectedIds = new Set(testCases.map((tc) => tc.id));
  },

  filterTestCases(category) {
    const cards = document.querySelectorAll(".tc-card");
    cards.forEach((card) => {
      const show = category === "All" || card.dataset.category === category;
      card.style.display = show ? "block" : "none";
    });
  },

  toggleExpand(id) {
    document.getElementById(`tc-${id}`)?.classList.toggle("expanded");
  },

  toggleSelect(id) {
    const chk = document.getElementById(`chk-${id}`);
    const card = document.getElementById(`tc-${id}`);
    if (chk.checked) {
      this.selectedIds.add(id);
      card.classList.add("selected");
    } else {
      this.selectedIds.delete(id);
      card.classList.remove("selected");
    }
  },

  selectAll(select) {
    this.testCases.forEach((tc) => {
      const chk = document.getElementById(`chk-${tc.id}`);
      const card = document.getElementById(`tc-${tc.id}`);
      if (chk) chk.checked = select;
      if (card) card.classList.toggle("selected", select);
      if (select) this.selectedIds.add(tc.id);
      else this.selectedIds.delete(tc.id);
    });
  },

  async viewCode(id) {
    const tc = this.testCases.find((t) => t.id === id);
    if (!tc || !this.appSummary) return;

    const card = document.getElementById(`tc-${id}`);
    const existingCode = card.querySelector(".code-block");
    if (existingCode) { existingCode.remove(); return; }

    App.showLoading("📝 Generating Playwright code...", "");
    try {
      const model = document.getElementById("modelSelect").value;
      const data = await API.generateCode(tc, this.appSummary, model);
      const codeEl = document.createElement("div");
      codeEl.className = "code-block";
      codeEl.textContent = data.code;
      card.querySelector(".tc-body").appendChild(codeEl);
    } catch (err) {
      App.toast("Code generation failed: " + err.message, "error");
    } finally {
      App.hideLoading();
    }
  },

  async runSelected() {
    const selected = this.testCases.filter((tc) => this.selectedIds.has(tc.id));
    if (selected.length === 0) { App.toast("Select at least one test case", "error"); return; }

    App.navigate("execution");
    await Execution.run(selected, this.appSummary);
  },
};

document.addEventListener("DOMContentLoaded", () => Generate.init());
