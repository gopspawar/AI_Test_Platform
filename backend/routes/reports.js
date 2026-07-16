const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const { listReports } = require("../services/reportService");

const REPORTS_DIR = process.env.REPORTS_DIR || path.join(__dirname, "../../reports");

router.get("/", (req, res) => {
  res.json({ reports: listReports() });
});

router.get("/:filename", (req, res) => {
  const filepath = path.join(REPORTS_DIR, req.params.filename);
  if (!fs.existsSync(filepath)) return res.status(404).json({ error: "Report not found" });
  res.sendFile(filepath);
});

router.delete("/:filename", (req, res) => {
  const filepath = path.join(REPORTS_DIR, req.params.filename);
  if (fs.existsSync(filepath)) fs.unlinkSync(filepath);
  res.json({ success: true });
});

module.exports = router;
