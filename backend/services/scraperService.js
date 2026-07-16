const { chromium, firefox, webkit } = require("playwright");

const BROWSER_MAP = { chromium, firefox, webkit };

/**
 * Deep-scrape a website and return structured application summary
 */
async function scrapeWebsite(url, browserType = "chromium") {
  const browser = await (BROWSER_MAP[browserType] || chromium).launch({ headless: true });
  const context = await browser.newContext({
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 800 },
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();

  try {
    // Try domcontentloaded first (most reliable), fall back gracefully
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    } catch (e) {
      // If that also fails, try with just commit
      await page.goto(url, { waitUntil: "commit", timeout: 15000 });
    }
    // Wait for page to settle
    try { await page.waitForLoadState("load", { timeout: 10000 }); } catch {}
    await page.waitForTimeout(2000);

    const summary = await page.evaluate(() => {
      const getText = (el) => (el?.innerText || el?.textContent || "").trim().slice(0, 100);

      // Navigation
      const navLinks = Array.from(document.querySelectorAll("nav a, header a, [role=navigation] a"))
        .map((a) => ({ text: getText(a), href: a.href }))
        .filter((l) => l.text)
        .slice(0, 20);

      // Forms
      const forms = Array.from(document.querySelectorAll("form")).map((f) => ({
        id: f.id || f.name || "",
        action: f.action || "",
        method: f.method || "get",
        fields: Array.from(f.querySelectorAll("input, select, textarea")).map((i) => ({
          type: i.type || i.tagName.toLowerCase(),
          name: i.name || i.id || i.placeholder || "",
          placeholder: i.placeholder || "",
          required: i.required,
          label: document.querySelector(`label[for="${i.id}"]`)?.innerText?.trim() || "",
        })),
      }));

      // Buttons
      const buttons = Array.from(document.querySelectorAll("button, [role=button], input[type=submit], input[type=button]"))
        .map((b) => getText(b))
        .filter(Boolean)
        .slice(0, 30);

      // Links
      const links = Array.from(document.querySelectorAll("a[href]"))
        .map((a) => ({ text: getText(a), href: a.href }))
        .filter((l) => l.text && !l.href.startsWith("javascript"))
        .slice(0, 40);

      // Images
      const images = Array.from(document.querySelectorAll("img"))
        .map((i) => ({ alt: i.alt, src: i.src?.slice(0, 80) }))
        .filter((i) => i.alt || i.src)
        .slice(0, 20);

      // Tables
      const tables = Array.from(document.querySelectorAll("table")).map((t) => ({
        headers: Array.from(t.querySelectorAll("th")).map(getText),
        rows: t.querySelectorAll("tr").length,
      }));

      // Inputs
      const inputs = Array.from(document.querySelectorAll("input, select, textarea")).map((i) => ({
        type: i.type || i.tagName.toLowerCase(),
        id: i.id,
        name: i.name,
        placeholder: i.placeholder,
        required: i.required,
      }));

      // Dropdowns
      const dropdowns = Array.from(document.querySelectorAll("select")).map((s) => ({
        name: s.name || s.id,
        options: Array.from(s.options).map((o) => o.text).slice(0, 10),
      }));

      // Cards / Product tiles
      const cards = Array.from(document.querySelectorAll(".card, .product, .item, [class*=card], [class*=product]"))
        .map((c) => getText(c))
        .filter(Boolean)
        .slice(0, 15);

      // Page title & meta
      const title = document.title;
      const description = document.querySelector('meta[name="description"]')?.content || "";

      // Headings
      const headings = Array.from(document.querySelectorAll("h1,h2,h3"))
        .map(getText)
        .filter(Boolean)
        .slice(0, 20);

      // Accessibility
      const ariaLabels = Array.from(document.querySelectorAll("[aria-label]"))
        .map((e) => e.getAttribute("aria-label"))
        .filter(Boolean)
        .slice(0, 20);

      // Detect features
      const hasAuth = !!(
        document.querySelector("[href*=login], [href*=signin], [action*=login]") ||
        document.querySelector("input[type=password]")
      );
      const hasCart = !!(document.querySelector("[class*=cart], [id*=cart], [aria-label*=cart]"));
      const hasSearch = !!(document.querySelector("input[type=search], [placeholder*=search i]"));
      const hasPagination = !!(document.querySelector("[class*=page], [aria-label*=page], .pagination"));

      return {
        title,
        description,
        url: window.location.href,
        headings,
        navLinks,
        forms,
        buttons,
        links,
        images,
        tables,
        inputs,
        dropdowns,
        cards,
        ariaLabels,
        features: { hasAuth, hasCart, hasSearch, hasPagination },
        totalElements: document.querySelectorAll("*").length,
      };
    });

    // Screenshot
    const screenshot = await page.screenshot({ type: "png", fullPage: false });
    summary.screenshotBase64 = screenshot.toString("base64");

    // Accessibility tree sample (page.accessibility deprecated — use ARIA snapshot)
    try {
      const snapshot = await page.locator("body").ariaSnapshot().catch(() => null);
      summary.accessibilitySnapshot = snapshot ? snapshot.slice(0, 3000) : "";
    } catch {
      summary.accessibilitySnapshot = "";
    }

    return summary;
  } finally {
    await browser.close();
  }
}

module.exports = { scrapeWebsite };
