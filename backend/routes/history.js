const express = require("express");
const router = express.Router();
const { listRuns, getRun, deleteRun } = require("../services/historyService");

router.get("/", (req, res) => {
  res.json({ runs: listRuns(50) });
});

router.get("/:id", (req, res) => {
  const run = getRun(req.params.id);
  if (!run) return res.status(404).json({ error: "Run not found" });
  res.json({ run });
});

router.delete("/:id", (req, res) => {
  deleteRun(req.params.id);
  res.json({ success: true });
});

module.exports = router;
