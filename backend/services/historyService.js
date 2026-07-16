const fs = require("fs");
const path = require("path");
const { v4: uuidv4 } = require("uuid");

const HISTORY_DIR = process.env.HISTORY_DIR || path.join(__dirname, "../../history");
if (!fs.existsSync(HISTORY_DIR)) fs.mkdirSync(HISTORY_DIR, { recursive: true });

const DB_FILE = path.join(HISTORY_DIR, "runs.json");

function loadDb() {
  if (!fs.existsSync(DB_FILE)) return [];
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf-8")); }
  catch { return []; }
}

function saveDb(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf-8");
}

function saveRun(runData) {
  const db = loadDb();
  const entry = { id: uuidv4(), savedAt: new Date().toISOString(), ...runData };
  db.unshift(entry);
  // Keep last 100 runs
  saveDb(db.slice(0, 100));
  return entry;
}

function listRuns(limit = 20) {
  return loadDb().slice(0, limit).map(({ id, appUrl, savedAt, summary, llmModel, llmSource, appTitle }) => ({
    id, appUrl, appTitle, savedAt, summary, llmModel, llmSource,
  }));
}

function getRun(id) {
  return loadDb().find((r) => r.id === id) || null;
}

function deleteRun(id) {
  const db = loadDb().filter((r) => r.id !== id);
  saveDb(db);
}

module.exports = { saveRun, listRuns, getRun, deleteRun };
