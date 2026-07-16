const { chromium } = require("playwright");

/**
 * Extract intelligent locators for every interactive element on the page
 */
async function extractLocators(url) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForTimeout(1500);

    const locators = await page.evaluate(() => {
      const score = (el) => {
        let s = 0;
        if (el.getAttribute("data-testid")) s += 40;
        if (el.id) s += 30;
        if (el.getAttribute("aria-label")) s += 25;
        if (el.getAttribute("name")) s += 20;
        if (el.getAttribute("role")) s += 15;
        if (el.placeholder) s += 10;
        if (el.innerText?.trim()) s += 5;
        return Math.min(s, 100);
      };

      const getXPath = (el) => {
        if (el.id) return `//*[@id="${el.id}"]`;
        const parts = [];
        while (el && el.nodeType === 1) {
          let idx = 1;
          let sib = el.previousSibling;
          while (sib) { if (sib.nodeType === 1 && sib.nodeName === el.nodeName) idx++; sib = sib.previousSibling; }
          parts.unshift(`${el.nodeName.toLowerCase()}[${idx}]`);
          el = el.parentNode;
        }
        return "/" + parts.join("/");
      };

      const elements = Array.from(document.querySelectorAll(
        "button, a, input, select, textarea, [role=button], [role=link], [role=checkbox], [role=radio], [role=combobox], [data-testid]"
      ));

      return elements.slice(0, 60).map((el) => {
        const tag = el.tagName.toLowerCase();
        const text = (el.innerText || el.value || el.placeholder || "").trim().slice(0, 60);
        const strategies = {};

        if (el.getAttribute("data-testid")) strategies["data-testid"] = `[data-testid="${el.getAttribute("data-testid")}"]`;
        if (el.id) strategies["id"] = `#${el.id}`;
        if (el.getAttribute("aria-label")) strategies["aria-label"] = `[aria-label="${el.getAttribute("aria-label")}"]`;
        if (el.getAttribute("name")) strategies["name"] = `[name="${el.getAttribute("name")}"]`;
        if (el.getAttribute("role")) strategies["role"] = `getByRole('${el.getAttribute("role")}')`;
        if (el.placeholder) strategies["placeholder"] = `getByPlaceholder('${el.placeholder}')`;
        if (text) strategies["text"] = `getByText('${text.slice(0, 40)}')`;
        if (el.className) strategies["css"] = `.${el.className.trim().split(" ")[0]}`;
        strategies["xpath"] = getXPath(el);

        const confidence = score(el);
        const bestStrategy = Object.keys(strategies)[0];

        return {
          tag,
          text,
          type: el.type || el.getAttribute("role") || tag,
          strategies,
          bestStrategy,
          bestLocator: strategies[bestStrategy],
          confidence,
          playwright: confidence >= 40
            ? `page.locator('${strategies["id"] || strategies["data-testid"] || strategies["css"] || strategies["xpath"]}')`
            : `page.getByText('${text.slice(0, 40)}')`,
        };
      });
    });

    return locators;
  } finally {
    await browser.close();
  }
}

/**
 * Self-healing: try alternative locator strategies when primary fails
 */
async function healLocator(page, failedLocator, context = {}) {
  const strategies = [
    () => page.getByText(context.text || ""),
    () => page.getByRole(context.role || "button", { name: context.name }),
    () => page.getByLabel(context.label || ""),
    () => page.getByPlaceholder(context.placeholder || ""),
    () => page.locator(context.css || "button"),
    () => page.locator(context.xpath || "//button"),
  ];

  for (const strategy of strategies) {
    try {
      const loc = strategy();
      const count = await loc.count();
      if (count > 0) {
        return { healed: true, locator: loc, strategy: strategy.toString() };
      }
    } catch {}
  }

  return { healed: false, locator: null };
}

module.exports = { extractLocators, healLocator };
