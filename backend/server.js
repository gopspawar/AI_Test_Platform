require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// Trust proxy — required for express-rate-limit to work correctly
app.set("trust proxy", 1);

// Expose io to routes
app.set("io", io);

// Security & middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(morgan("dev"));
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Rate limiting — generous limits for local dev
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/", limiter);

// Static directories
const dirs = ["reports", "history", "screenshots", "videos", "traces", "exports"];
dirs.forEach((d) => {
  const p = path.join(__dirname, "..", d);
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
  app.use(`/${d}`, express.static(p));
});

// Serve frontend
app.use(express.static(path.join(__dirname, "..", "frontend")));

// Routes
app.use("/api/analyze", require("./routes/analyze"));
app.use("/api/testcases", require("./routes/testcases"));
app.use("/api/execute", require("./routes/execute"));
app.use("/api/reports", require("./routes/reports"));
app.use("/api/history", require("./routes/history"));
app.use("/api/settings", require("./routes/settings"));
app.use("/api/chat", require("./routes/chat"));
app.use("/api/export", require("./routes/export"));
app.use("/api/models", require("./routes/models"));

// SPA fallback
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "frontend", "index.html"));
});

// Socket.IO for real-time execution updates
io.on("connection", (socket) => {
  console.log("[WS] Client connected:", socket.id);
  socket.on("disconnect", () => console.log("[WS] Client disconnected:", socket.id));
});

// Error handler
app.use((err, req, res, next) => {
  console.error("[ERROR]", err.message);
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🚀 AI Test Automation Platform running at http://localhost:${PORT}\n`);
});

module.exports = { app, io };
