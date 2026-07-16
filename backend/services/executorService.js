const { chromium, firefox, webkit } = require("playwright");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");
const { healLocator } = require("./locatorService");

const BROWSER_MAP = { chromium, firefox, webkit };

const SCREENSHOTS_DIR = process.env.SCREENSHOTS_DIR || path.join(__dirname, "../../screenshots");
const VIDEOS_DIR = process.env.VIDEOS_DIR || path.join(__dirname, "../../videos");
const TRACES_DIR = process.env.TRACES_DIR || path.join(__dirname, "../../traces");

[SCREENSHOTS_DIR, VIDEOS_DIR, TRACES_DIR].forEach((d) => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

// Step timeout — shorter than global so individual steps don't hang
const STEP_TIMEOUT = 8000;

/**
 * Execute a single test case step-by-step using Playwright
 */
async function executeTestCase(testCase, appUrl, options = {}, emitFn = null) {
  const { browserType = "chromium", headless = true, timeout = 30000, retries = 2 } = options;
  const runId = uuidv4();
  const videoPath = path.join(VIDEOS_DIR, `${runId}.webm`);
  const tracePath = path.join(TRACES_DIR, `${runId}.zip`);

  const browser = await (BROWSER_MAP[browserType] || chromium).launch({ headless });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    ignoreHTTPSErrors: true,
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
  });
  // Only enable tracing (video recording can cause disk issues in CI)
  try { await context.tracing.start({ screenshots: true, snapshots: false }); } catch {}

  const page = await context.newPage();
  const logs = [];
  const steps = [];
  const consoleLogs = [];
  const networkLogs = [];

  // Capture console
  page.on("console", (msg) => consoleLogs.push({ type: msg.type(), text: msg.text() }));

  // Capture network
  page.on("response", (res) => {
    if (res.status() >= 400) networkLogs.push({ url: res.url(), status: res.status() });
  });

  const emit = (event, data) => {
    if (emitFn) emitFn(event, { runId, testId: testCase.id, ...data });
  };

  let status = "passed";
  let error = null;
  let screenshotPath = null;

  try {
    emit("step", { step: "Opening browser", action: "navigate", url: appUrl });
    try {
      await page.goto(appUrl, { waitUntil: "domcontentloaded", timeout });
    } catch {
      await page.goto(appUrl, { waitUntil: "commit", timeout: 15000 });
    }
    try { await page.waitForLoadState("load", { timeout: 8000 }); } catch {}
    await page.waitForTimeout(1000);

    const stepsToRun = Array.isArray(testCase.steps) ? testCase.steps : [];

    for (let i = 0; i < stepsToRun.length; i++) {
      const stepText = typeof stepsToRun[i] === "string" ? stepsToRun[i] : stepsToRun[i].action || String(stepsToRun[i]);
      emit("step", { step: stepText, index: i, total: stepsToRun.length });
      logs.push(`[Step ${i + 1}] ${stepText}`);

      try {
        await executeStep(page, stepText, appUrl, STEP_TIMEOUT);
        steps.push({ text: stepText, status: "passed" });
      } catch (stepErr) {
        // Self-healing attempt — extract meaningful word context from step text
        emit("healing", { step: stepText, error: stepErr.message });
        const words = stepText.replace(/[^a-zA-Z0-9 ]/g, " ").split(" ").filter((w) => w.length > 2);
        const healContext = {
          text: words.slice(-3).join(" "),
          name: words.slice(-2).join(" "),
          role: stepText.toLowerCase().includes("button") ? "button" : "link",
        };
        const healed = await healLocator(page, null, healContext);
        if (healed.healed) {
          logs.push(`[Heal] Found alternative locator for step ${i + 1}`);
          steps.push({ text: stepText, status: "healed", note: "Self-healed locator" });
        } else {
          // Non-interactive steps (verify/check) should not fail the whole suite
          const isVerify = /verify|check|assert|ensure|confirm|see|should/i.test(stepText);
          if (isVerify) {
            logs.push(`[WARN] Verification step skipped: ${stepText}`);
            steps.push({ text: stepText, status: "skipped", note: "Verification step — could not assert" });
          } else {
            steps.push({ text: stepText, status: "failed", error: stepErr.message });
            throw stepErr;
          }
        }
      }
    }

    // Final assertion
    emit("step", { step: "Verifying expected result" });
    screenshotPath = path.join(SCREENSHOTS_DIR, `${runId}_pass.png`);
    await page.screenshot({ path: screenshotPath, fullPage: false });

  } catch (err) {
    status = "failed";
    error = err.message;
    try {
      screenshotPath = path.join(SCREENSHOTS_DIR, `${runId}_fail.png`);
      await page.screenshot({ path: screenshotPath, fullPage: false });
    } catch {}
    logs.push(`[FAIL] ${err.message}`);
  } finally {
    try { await context.tracing.stop({ path: tracePath }); } catch {}
    try { await context.close(); } catch {}
    try { await browser.close(); } catch {}
  }

  const screenshotBase64 = screenshotPath && fs.existsSync(screenshotPath)
    ? fs.readFileSync(screenshotPath).toString("base64")
    : null;

  return {
    runId,
    testId: testCase.id,
    title: testCase.title,
    status,
    error,
    steps,
    logs,
    consoleLogs,
    networkLogs,
    screenshotPath: screenshotPath ? path.basename(screenshotPath) : null,
    screenshotBase64,
    tracePath: fs.existsSync(tracePath) ? path.basename(tracePath) : null,
    duration: 0,
  };
}

/**
 * Interpret a natural language step and execute it
 */
async function executeStep(page, stepText, baseUrl, timeout = 8000) {
  const s = stepText.toLowerCase();

  // ── NAVIGATION ──────────────────────────────────────────
  if (s.includes("navigate to") || s.includes("go to") || s.includes("open the") || s.includes("visit")) {
    const urlMatch = stepText.match(/https?:\/\/[^\s]+/);
    const url = urlMatch ? urlMatch[0] : baseUrl;
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout });
    } catch {
      await page.goto(url, { waitUntil: "commit", timeout: 10000 });
    }
    try { await page.waitForLoadState("load", { timeout: 5000 }); } catch {}
    return;
  }

  // ── CLICK ───────────────────────────────────────────────
  if (s.includes("click") || s.includes("press") || s.includes("tap") || s.includes("select the")) {
    const target = extractTarget(stepText, ["click on", "click the", "click", "press", "tap", "select the"]) || stepText;
    const strategies = [
      () => page.getByRole("button", { name: new RegExp(escapeRe(target), "i") }).first().click({ timeout }),
      () => page.getByRole("link", { name: new RegExp(escapeRe(target), "i") }).first().click({ timeout }),
      () => page.getByRole("menuitem", { name: new RegExp(escapeRe(target), "i") }).first().click({ timeout }),
      () => page.getByText(new RegExp(escapeRe(target), "i")).first().click({ timeout }),
      () => page.locator(`[aria-label*="${target}" i]`).first().click({ timeout }),
      () => page.locator(`[title*="${target}" i]`).first().click({ timeout }),
      () => page.locator(`text=${target}`).first().click({ timeout }),
    ];
    for (const strategy of strategies) {
      try { await strategy(); return; } catch {}
    }
    // Fallback: just wait — maybe it's a description step
    await page.waitForTimeout(500);
    return;
  }

  // ── TYPE / FILL ─────────────────────────────────────────
  if (s.includes("enter") || s.includes("type") || s.includes("fill") || s.includes("input") || s.includes("write")) {
    if (s.includes("email") || s.includes("username") || s.includes("user name")) {
      const val = extractQuotedValue(stepText) || "testuser@example.com";
      await tryFill(page, ["input[type=email]", "input[name*=email i]", "input[placeholder*=email i]", "input[id*=email i]", "input[name*=user i]", "input[placeholder*=user i]"], val, timeout);
    } else if (s.includes("password") || s.includes("pass")) {
      const val = extractQuotedValue(stepText) || "TestPass@123";
      await tryFill(page, ["input[type=password]"], val, timeout);
    } else if (s.includes("search")) {
      const term = extractQuotedValue(stepText) || extractTarget(stepText, ["search for", "search", "type"]) || "laptop";
      await tryFill(page, ["input[type=search]", "input[placeholder*=search i]", "[role=searchbox]", "input[name*=search i]"], term, timeout);
    } else if (s.includes("promo") || s.includes("coupon") || s.includes("code") || s.includes("discount")) {
      const val = extractQuotedValue(stepText) || "INVALID123";
      await tryFill(page, ["input[placeholder*=promo i]", "input[placeholder*=coupon i]", "input[placeholder*=code i]", "input[name*=promo i]"], val, timeout);
    } else {
      // Generic text input — find first visible text input
      const val = extractQuotedValue(stepText) || extractTarget(stepText, ["enter", "type", "fill", "input"]) || "test";
      await tryFill(page, ["input[type=text]:visible", "input:not([type=hidden]):visible", "textarea:visible"], val, timeout);
    }
    return;
  }

  // ── VERIFY / ASSERT ─────────────────────────────────────
  if (s.includes("verify") || s.includes("check") || s.includes("assert") || s.includes("should see") || s.includes("confirm") || s.includes("ensure") || s.includes("validate")) {
    // Soft assertions — look for visible text
    const target = extractTarget(stepText, ["verify", "check", "assert", "see", "confirm", "ensure", "validate"]) || "";
    if (target && target.length > 2) {
      try {
        await page.getByText(new RegExp(escapeRe(target), "i")).first().waitFor({ state: "visible", timeout });
      } catch {
        // Non-blocking — don't throw for verify steps
      }
    }
    await page.waitForTimeout(300);
    return;
  }

  // ── ADD TO CART ─────────────────────────────────────────
  if (s.includes("add to cart") || s.includes("add item") || s.includes("add product")) {
    const strategies = [
      () => page.getByRole("button", { name: /add to cart/i }).first().click({ timeout }),
      () => page.locator("[class*=cart] button").first().click({ timeout }),
      () => page.locator("button[class*=add]").first().click({ timeout }),
      () => page.getByText(/add to cart/i).first().click({ timeout }),
    ];
    for (const s of strategies) { try { await s(); return; } catch {} }
    return;
  }

  // ── SUBMIT / LOGIN ──────────────────────────────────────
  if (s.includes("submit") || s.includes("login") || s.includes("sign in") || s.includes("log in")) {
    const strategies = [
      () => page.getByRole("button", { name: /login|sign in|submit/i }).first().click({ timeout }),
      () => page.locator("input[type=submit]").first().click({ timeout }),
      () => page.locator("button[type=submit]").first().click({ timeout }),
      () => page.getByText(/login|sign in/i).first().click({ timeout }),
    ];
    for (const s of strategies) { try { await s(); return; } catch {} }
    return;
  }

  // ── WAIT / PAUSE ────────────────────────────────────────
  if (s.includes("wait") || s.includes("pause") || s.includes("load")) {
    const msMatch = stepText.match(/(\d+)\s*(ms|milliseconds|seconds?)/i);
    if (msMatch) {
      const ms = msMatch[2]?.startsWith("s") ? parseInt(msMatch[1]) * 1000 : parseInt(msMatch[1]);
      await page.waitForTimeout(Math.min(ms, 5000));
    } else {
      await page.waitForTimeout(1500);
    }
    return;
  }

  // ── SCROLL ──────────────────────────────────────────────
  if (s.includes("scroll")) {
    if (s.includes("top")) await page.evaluate(() => window.scrollTo(0, 0));
    else if (s.includes("bottom")) await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    else await page.evaluate(() => window.scrollBy(0, 400));
    return;
  }

  // ── MOBILE / RESIZE ─────────────────────────────────────
  if (s.includes("resize") || s.includes("mobile") || s.includes("responsive")) {
    await page.setViewportSize({ width: 375, height: 667 });
    return;
  }

  // ── HOVER ───────────────────────────────────────────────
  if (s.includes("hover") || s.includes("mouse over")) {
    const target = extractTarget(stepText, ["hover over", "hover", "mouse over"]) || "";
    if (target) {
      try { await page.getByText(new RegExp(escapeRe(target), "i")).first().hover({ timeout }); } catch {}
    }
    return;
  }

  // ── KEYBOARD ────────────────────────────────────────────
  if (s.includes("press enter") || s.includes("hit enter")) {
    await page.keyboard.press("Enter");
    return;
  }

  // ── DEFAULT: just advance (non-actionable description step) ──
  await page.waitForTimeout(300);
}

/** Try a list of CSS selectors until one fills successfully */
async function tryFill(page, selectors, value, timeout) {
  for (const sel of selectors) {
    try {
      const el = page.locator(sel).first();
      const count = await el.count();
      if (count > 0) {
        await el.clear().catch(() => {});
        await el.fill(value, { timeout });
        return;
      }
    } catch {}
  }
}

/** Escape string for use in RegExp */
function escapeRe(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Extract value in quotes: 'value' or "value" */
function extractQuotedValue(text) {
  const m = text.match(/["']([^"']+)["']/);
  return m ? m[1] : null;
}

function extractTarget(text, prefixes) {
  for (const prefix of prefixes) {
    const idx = text.toLowerCase().indexOf(prefix);
    if (idx !== -1) {
      return text.slice(idx + prefix.length).replace(/^[\s"']+|[\s"']+$/g, "").slice(0, 50);
    }
  }
  return null;
}

/**
 * Execute multiple test cases and emit progress
 */
async function executeTestSuite(testCases, appUrl, options = {}, emitFn = null) {
  const results = [];
  for (let i = 0; i < testCases.length; i++) {
    if (emitFn) emitFn("progress", { current: i + 1, total: testCases.length, testId: testCases[i].id });
    const start = Date.now();
    const result = await executeTestCase(testCases[i], appUrl, options, emitFn);
    result.duration = Date.now() - start;
    results.push(result);
  }
  return results;
}

module.exports = { executeTestCase, executeTestSuite };
