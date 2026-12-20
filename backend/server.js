require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const { requireDB } = require("./config/db");
const workspaceRoutes = require("./routes/workspace");
const groupRoutes = require("./routes/groups");
const expenseRoutes = require("./routes/expenses");
const allExpensesRoutes = require("./routes/allExpenses");
const { ensurePrimaryUser } = require("./middleware/auth");

const app = express();

function normalizeOrigin(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

const rawOrigins = process.env.CLIENT_URL || "http://localhost:5173";
const allowedOrigins = rawOrigins
  .split(",")
  .map(normalizeOrigin)
  .filter(Boolean);
const allowVercelPreviews = process.env.ALLOW_VERCEL_PREVIEWS === "true";

function isOriginAllowed(origin) {
  if (!origin) return true; // curl, Render health checks, server-to-server
  const normalized = normalizeOrigin(origin);
  if (allowedOrigins.includes("*")) return true;
  if (allowedOrigins.includes(normalized)) return true;
  if (allowVercelPreviews && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized)) {
    return true;
  }
  return false;
}

const corsOptions = {
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) return callback(null, true);
    const err = new Error(`CORS blocked for origin: ${origin}`);
    err.status = 403;
    return callback(err);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
};

app.use(cors(corsOptions));
app.use(express.json({ limit: "1mb" }));

// Health check endpoint (works even if MongoDB is still connecting or unconfigured)
app.get("/api/health", (req, res) => {
  const dbStateMap = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  const dbStatus = dbStateMap[mongoose.connection.readyState] || "disconnected";
  res.status(200).json({
    status: "ok",
    app: "Hisabify",
    tagline: "Split Smart. Stay Sorted.",
    developer: "Deepak Gupta",
    db: dbStatus,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

// Require live DB for all data routes so failures return honest 503 JSON
app.use("/api", requireDB, workspaceRoutes);
app.use("/api/groups", requireDB, groupRoutes);
app.use("/api/groups", requireDB, expenseRoutes);
app.use("/api/expenses", requireDB, allExpensesRoutes);

// 404 handler for unknown API routes
app.use("/api/*", (req, res) => {
  res.status(404).json({ message: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Global error handler
app.use((err, req, res, next) => {
  if (err.name === "CastError") {
    return res.status(400).json({ message: "Invalid ID format" });
  }
  if (err.name === "ValidationError") {
    return res.status(400).json({ message: err.message });
  }
  const status = err.status || 500;
  if (status >= 500) {
    console.error("[Hisabify API Error]", err.stack || err.message);
  }
  res.status(status).json({ message: err.message || "Internal server error" });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error(`Socket.IO CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST"],
  },
  transports: ["websocket", "polling"],
});
app.set("io", io);

// groupId -> Map(socketId -> { name, color })
const presence = new Map();

io.on("connection", (socket) => {
  socket.on("user:register", ({ userId }) => {
    if (userId) socket.join(`user:${userId}`);
  });

  socket.on("group:join", ({ groupId, userName, color }) => {
    if (!groupId) return;
    socket.join(groupId);
    socket.data.groupId = groupId;

    if (!presence.has(groupId)) presence.set(groupId, new Map());
    presence.get(groupId).set(socket.id, { name: userName || "Guest", color: color || "#6D28D9" });

    io.to(groupId).emit("group:presence", Array.from(presence.get(groupId).values()));
  });

  socket.on("disconnect", () => {
    const groupId = socket.data.groupId;
    if (groupId && presence.has(groupId)) {
      presence.get(groupId).delete(socket.id);
      if (presence.get(groupId).size === 0) {
        presence.delete(groupId);
      } else {
        io.to(groupId).emit("group:presence", Array.from(presence.get(groupId).values()));
      }
    }
  });
});

// Connect to MongoDB & initialize workspace primary profile
async function startServer() {
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Hisabify API running on port ${PORT} (allowed origins: ${allowedOrigins.join(", ")})`);
  });

  const connected = await connectDB();
  if (connected) {
    await ensurePrimaryUser().catch((err) =>
      console.error("[Hisabify Init] Could not initialize primary profile:", err.message)
    );
  }
}

startServer();
