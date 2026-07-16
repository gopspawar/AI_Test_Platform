# 🤖 AI Test Automation Platform

A production-ready **AI-powered web application** for automated website testing using LLMs (Ollama), Playwright, and a modern dashboard UI. **Zero coding knowledge required.**

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔍 AI Website Analysis | Scrapes navigation, forms, buttons, products, auth flows |
| 🤖 AI Test Generation | LLM-powered test case generation (Functional, Smoke, Negative, A11y...) |
| 🎭 Playwright Execution | Automated browser testing with screenshots & traces |
| 🔧 Self-Healing | Auto-detects and fixes broken locators |
| 📊 Dashboard | Real-time stats, pass rate, recent runs |
| 📄 Reports | HTML + JSON reports with screenshots |
| 🕐 History | Full execution history with rerun & export |
| 💬 AI Chat | Ask AI about failures, generate more tests, fix locators |
| 📦 Export | Download Playwright project as ZIP |
| ⚙️ Settings | Configure model, browser, timeouts, retries |
| 🌙 Themes | Dark & Light mode |

---

## 🚀 Quick Start

### 1. Prerequisites
- Node.js 18+
- (Optional) [Ollama](https://ollama.com) for AI-powered generation

### 2. Install
```bash
cd ai-test-platform
npm install
```

### 3. Configure
```bash
cp .env.example .env
# Edit .env if needed (defaults work out of the box)
```

### 4. (Optional) Set up Ollama
```bash
# Install from https://ollama.com
ollama pull llama3.2        # recommended
ollama pull qwen2.5-coder   # for code generation
ollama pull mistral         # fast and capable
```

### 5. Run
```bash
npm start
# Open http://localhost:3000
```

---

## 🎯 How to Use

1. Open **http://localhost:3000**
2. Enter a website URL (e.g., `https://www.demoblaze.com`)
3. Click **Analyze Website**
4. Click **Generate Test Cases**
5. Select tests and click **Run Selected Tests**
6. View results in **Execution** tab
7. Download report from **Reports** tab

---

## 📁 Project Structure

```
ai-test-platform/
├── backend/
│   ├── server.js              # Express server + Socket.IO
│   ├── routes/                # API routes
│   │   ├── analyze.js         # Website scraping
│   │   ├── testcases.js       # Test generation
│   │   ├── execute.js         # Playwright execution
│   │   ├── reports.js         # Report management
│   │   ├── history.js         # Run history
│   │   ├── chat.js            # AI chat
│   │   ├── export.js          # ZIP export
│   │   ├── models.js          # Ollama models
│   │   └── settings.js        # Settings
│   └── services/
│       ├── ollamaService.js   # Ollama LLM client
│       ├── scraperService.js  # Playwright scraper
│       ├── testGeneratorService.js  # AI test gen
│       ├── locatorService.js  # Locator extraction + self-healing
│       ├── executorService.js # Test execution engine
│       ├── reportService.js   # HTML/JSON reports
│       └── historyService.js  # History persistence
├── frontend/
│   ├── index.html             # Single-page app
│   ├── css/
│   │   ├── main.css           # Base styles + themes
│   │   ├── components.css     # Page-specific components
│   │   └── animations.css     # Animations + effects
│   └── js/
│       ├── app.js             # Core app + navigation
│       ├── api.js             # API client
│       ├── generate.js        # Generate page
│       ├── execution.js       # Execution page
│       ├── dashboard.js       # Dashboard
│       ├── reports.js         # Reports page
│       ├── history.js         # History page
│       ├── chat.js            # AI chat
│       └── settings.js        # Settings page
├── reports/                   # Generated reports
├── history/                   # Run history DB
├── screenshots/               # Test screenshots
├── videos/                    # Test videos
├── traces/                    # Playwright traces
├── exports/                   # ZIP exports
├── .env.example
├── package.json
└── README.md
```

---

## 🔧 Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Server port |
| `OLLAMA_HOST` | `http://127.0.0.1:11434` | Ollama server URL |
| `OLLAMA_DEFAULT_MODEL` | `llama3.2` | Default AI model |
| `PLAYWRIGHT_HEADLESS` | `true` | Run browsers headlessly |
| `PLAYWRIGHT_TIMEOUT` | `30000` | Test timeout (ms) |
| `PLAYWRIGHT_RETRIES` | `2` | Retry failed tests |

---

## 🤖 Supported AI Models (via Ollama)

- `llama3.2` — General purpose, great for test generation
- `qwen2.5-coder` — Excellent for Playwright code generation
- `deepseek-coder` — Strong code generation
- `mistral` — Fast and capable
- `codellama` — Code-focused

> **No Ollama?** The platform works without it using the built-in rule-based test generator.

---

## 📊 API Endpoints

| Method | Path | Description |
|---|---|---|
| POST | `/api/analyze` | Analyze a website |
| POST | `/api/testcases/generate` | Generate test cases |
| POST | `/api/testcases/code` | Generate Playwright code |
| POST | `/api/execute` | Execute tests |
| GET | `/api/reports` | List reports |
| GET | `/api/history` | List history |
| POST | `/api/chat` | AI chat |
| POST | `/api/export` | Export as ZIP |
| GET | `/api/models` | List Ollama models |
| GET/POST | `/api/settings` | Get/save settings |

---

## 🌐 Tested With

- https://rahulshettyacademy.com/client
- https://www.demoblaze.com
- https://rahulshettyacademy.com/seleniumPractise/#/
- https://www.greenkart.com

---

## 🔮 Future Roadmap

- Selenium / Cypress / Appium support
- API testing (REST / GraphQL)
- BrowserStack / LambdaTest integration
- GitHub Actions CI/CD integration
- Google / GitHub OAuth
- PDF report generation
- Performance testing integration

---

## 📄 License
MIT — Built by Gopal
