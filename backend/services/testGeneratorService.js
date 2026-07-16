const { generate, generateJson, isOllamaAvailable } = require("./ollamaService");
const { v4: uuidv4 } = require("uuid");

const CATEGORIES = [
  "Functional", "Regression", "Smoke", "Sanity",
  "Negative", "Boundary", "Accessibility", "UI",
  "Responsive", "Security",
];

/**
 * Build prompt for test case generation
 */
function buildTestCasePrompt(appSummary, count = 10) {
  const features = Object.entries(appSummary.features || {})
    .filter(([, v]) => v).map(([k]) => k).join(", ") || "none detected";
  return `You are a senior QA automation engineer. Analyze this web application and generate exactly ${count} test cases.

APP: ${appSummary.title} — ${appSummary.url}
FEATURES: ${features}
NAVIGATION: ${appSummary.navLinks?.slice(0, 8).map((l) => l.text).join(", ") || "none"}
BUTTONS: ${appSummary.buttons?.slice(0, 10).join(", ") || "none"}
FORMS: ${appSummary.forms?.length || 0} form(s), fields: ${appSummary.forms?.flatMap((f) => (f.fields || []).map((fi) => fi.name || fi.placeholder)).filter(Boolean).slice(0, 8).join(", ") || "none"}
PRODUCTS/CARDS: ${appSummary.cards?.slice(0, 5).join(", ") || "none"}
HEADINGS: ${appSummary.headings?.slice(0, 5).join(", ") || "none"}

COVER these categories proportionally: Functional, Smoke, Negative, Boundary, Accessibility, UI, Responsive.

RULES:
- Each step: short actionable sentence, max 8 words
- steps array: exactly 3-4 items
- Compact JSON — no whitespace between properties
- Return ONLY the JSON array — absolutely NO markdown, NO text before or after
- Start your response with [ and end with ]

EXAMPLE of ONE item (follow exactly):
[{"id":"TC-001","title":"Verify page loads","category":"Smoke","priority":"High","severity":"Critical","description":"Page should load without errors","preconditions":["Browser is open"],"steps":["Navigate to app URL","Wait for page load"],"expectedResult":"Page title is visible","automationCandidate":true,"risk":"Low","tags":["smoke"]}]`;
}

/**
 * Build prompt for Playwright code generation
 */
function buildPlaywrightCodePrompt(testCase, appSummary) {
  return `You are a Playwright automation expert. Generate production-ready Playwright JavaScript test code for this test case.

TEST CASE:
${JSON.stringify(testCase, null, 2)}

APP URL: ${appSummary.url}
APP TITLE: ${appSummary.title}
BUTTONS AVAILABLE: ${appSummary.buttons?.slice(0, 15).join(", ")}
INPUTS AVAILABLE: ${appSummary.inputs?.slice(0, 10).map((i) => `${i.type}[${i.name || i.placeholder}]`).join(", ")}

Generate ONLY valid Playwright JavaScript code using:
- test() and expect() from @playwright/test
- Smart locators: getByRole(), getByLabel(), getByText(), getByPlaceholder(), locator()
- Proper waits and assertions
- Screenshot on failure
- No hardcoded waits

Return ONLY the code block, no explanation:`;
}

/**
 * Parse JSON array from LLM response — handles markdown fences, truncation
 */
function parseTestCasesFromLLM(raw) {
  // Strip markdown fences
  let cleaned = raw.replace(/```(?:json)?\n?/gi, "").replace(/```/g, "").trim();

  // Find outermost JSON array
  const start = cleaned.indexOf("[");
  if (start === -1) return [];

  let depth = 0;
  let end = -1;
  for (let i = start; i < cleaned.length; i++) {
    if (cleaned[i] === "[") depth++;
    else if (cleaned[i] === "]") { depth--; if (depth === 0) { end = i; break; } }
  }

  if (end === -1) {
    // Truncated — try to close it
    cleaned = cleaned.slice(start);
    // Remove last incomplete object
    const lastComma = cleaned.lastIndexOf(",");
    if (lastComma > 0) cleaned = cleaned.slice(0, lastComma) + "]";
    else cleaned += "]";
  } else {
    cleaned = cleaned.slice(start, end + 1);
  }

  try {
    const arr = JSON.parse(cleaned);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

/**
 * Fallback rule-based test case generator
 */
function generateFallbackTestCases(appSummary) {
  const cases = [];
  let idx = 1;

  const add = (title, category, priority, severity, steps, expected, tags = []) => {
    cases.push({
      id: `TC-${String(idx++).padStart(3, "0")}`,
      title,
      category,
      priority,
      severity,
      description: title,
      preconditions: [`${appSummary.title} is open in browser`],
      steps,
      expectedResult: expected,
      automationCandidate: true,
      risk: priority === "High" ? "High - core workflow" : "Medium",
      tags,
      playwrightCode: null,
    });
  };

  add("Verify page loads successfully", "Smoke", "High", "Critical",
    ["Navigate to " + appSummary.url, "Wait for page to load"],
    "Page title is visible and no console errors", ["smoke", "load"]);

  add("Verify page title is correct", "Functional", "Medium", "Major",
    ["Navigate to " + appSummary.url],
    `Page title contains "${appSummary.title}"`, ["title"]);

  if (appSummary.features?.hasAuth) {
    add("Verify login with valid credentials", "Functional", "High", "Critical",
      ["Navigate to login page", "Enter valid email", "Enter valid password", "Click Login"],
      "User is logged in and redirected to dashboard", ["auth", "login"]);

    add("Verify login with invalid credentials", "Negative", "High", "Major",
      ["Navigate to login page", "Enter invalid email", "Enter wrong password", "Click Login"],
      "Error message is displayed", ["auth", "negative"]);

    add("Verify login fields are required", "Boundary", "Medium", "Minor",
      ["Navigate to login page", "Leave fields empty", "Click Login"],
      "Validation errors are shown", ["auth", "validation"]);
  }

  if (appSummary.features?.hasCart) {
    add("Verify add product to cart", "Functional", "High", "Critical",
      ["Browse products", "Click Add to Cart on a product"],
      "Product appears in cart", ["cart"]);

    add("Verify cart count updates", "Functional", "High", "Major",
      ["Add multiple products to cart"],
      "Cart count matches number of items added", ["cart"]);

    add("Verify remove product from cart", "Functional", "Medium", "Major",
      ["Add product to cart", "Navigate to cart", "Remove product"],
      "Product is removed and cart updates", ["cart"]);
  }

  if (appSummary.features?.hasSearch) {
    add("Verify search returns results", "Functional", "High", "Major",
      ["Enter a search term", "Submit search"],
      "Relevant results are displayed", ["search"]);

    add("Verify search with no results", "Negative", "Medium", "Minor",
      ["Enter a nonsense search term", "Submit search"],
      "No results message is displayed", ["search", "negative"]);
  }

  if (appSummary.navLinks?.length > 0) {
    add("Verify navigation links work", "Functional", "Medium", "Major",
      ["Click each navigation link"],
      "Each link navigates to correct page without 404", ["navigation"]);
  }

  add("Verify page is responsive on mobile", "Responsive", "Medium", "Major",
    ["Resize browser to 375px width", "Check layout"],
    "Page renders correctly without horizontal scroll", ["responsive", "mobile"]);

  add("Verify no broken images", "UI", "Low", "Minor",
    ["Load the page", "Check all images"],
    "All images load successfully", ["ui", "images"]);

  add("Verify accessibility - keyboard navigation", "Accessibility", "Medium", "Major",
    ["Load the page", "Tab through interactive elements"],
    "All interactive elements are focusable via keyboard", ["a11y"]);

  add("Verify HTTPS and secure connection", "Security", "High", "Critical",
    ["Check URL protocol"],
    "Page loads over HTTPS", ["security"]);

  return cases.slice(0, 12);
}

/**
 * Build per-test-case prompt (generates ONE test case at a time for reliability)
 */
function buildSingleTestPrompt(appSummary, category, index, total) {
  const features = Object.entries(appSummary.features || {})
    .filter(([, v]) => v).map(([k]) => k).join(", ") || "none";
  return `Generate ONE QA test case (number ${index} of ${total}) for this web app.

APP: ${appSummary.title} (${appSummary.url})
FEATURES: ${features}
BUTTONS: ${appSummary.buttons?.slice(0, 6).join(", ") || "none"}
CATEGORY TO TEST: ${category}

Return a single JSON OBJECT (not an array) with these exact fields:
{
  "id": "TC-${String(index).padStart(3, "0")}",
  "title": "short test title",
  "category": "${category}",
  "priority": "High|Medium|Low",
  "severity": "Critical|Major|Minor",
  "description": "one sentence",
  "preconditions": ["one precondition"],
  "steps": ["step 1", "step 2", "step 3"],
  "expectedResult": "expected outcome",
  "automationCandidate": true,
  "risk": "brief risk",
  "tags": ["tag1"]
}`;
}

/**
 * Main: generate test cases using LLM (one at a time) or fallback
 */
async function generateTestCases(appSummary, model, count = 10) {
  const available = await isOllamaAvailable();

  if (available) {
    try {
      // Determine categories to cover proportionally
      const cats = [];
      const pool = ["Functional", "Smoke", "Negative", "Functional", "Boundary", "UI", "Accessibility", "Responsive", "Functional", "Negative"];
      if (appSummary.features?.hasAuth) pool.unshift("Functional", "Negative");
      if (appSummary.features?.hasCart) pool.unshift("Functional", "Functional");
      if (appSummary.features?.hasSearch) pool.unshift("Functional");
      for (let i = 0; i < count; i++) cats.push(pool[i % pool.length]);

      const testCases = [];
      for (let i = 0; i < Math.min(count, 8); i++) {
        // Generate each test case individually using format:json
        try {
          const prompt = buildSingleTestPrompt(appSummary, cats[i], i + 1, count);
          const raw = await generateJson(prompt, model);
          const obj = JSON.parse(raw);
          if (obj && obj.title && Array.isArray(obj.steps)) {
            testCases.push({ ...obj, id: `TC-${String(i + 1).padStart(3, "0")}` });
          }
        } catch (e) {
          console.warn(`[TestGen] TC-${i+1} failed:`, e.message);
        }
      }

      console.log(`[TestGen] LLM generated ${testCases.length}/${count} test cases`);
      if (testCases.length >= Math.min(3, count)) {
        return { testCases, source: "llm" };
      }
      console.warn("[TestGen] LLM produced too few valid cases — using fallback");
    } catch (e) {
      console.warn("[TestGen] LLM generation failed:", e.message);
    }
  }

  return { testCases: generateFallbackTestCases(appSummary), source: "fallback" };
}

/**
 * Generate Playwright code for a test case
 */
async function generatePlaywrightCode(testCase, appSummary, model) {
  const available = await isOllamaAvailable();
  if (!available) return generateFallbackCode(testCase, appSummary);

  try {
    const prompt = buildPlaywrightCodePrompt(testCase, appSummary);
    const raw = await generate(prompt, model);
    const codeMatch = raw.match(/```(?:javascript|js|typescript|ts)?\n([\s\S]*?)```/);
    return codeMatch ? codeMatch[1] : raw;
  } catch {
    return generateFallbackCode(testCase, appSummary);
  }
}

function generateFallbackCode(tc, appSummary) {
  const steps = tc.steps?.map((s) => `  // ${s}`).join("\n") || "  // steps here";
  return `const { test, expect } = require('@playwright/test');

test('${tc.title}', async ({ page }) => {
  await page.goto('${appSummary.url}');
${steps}
  // TODO: Add assertions based on expected result:
  // ${tc.expectedResult}
});`;
}

module.exports = { generateTestCases, generatePlaywrightCode, CATEGORIES };
