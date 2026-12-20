require("dotenv").config();
const express = require("express");
const http = require("http");
const cors = require("cors");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const workspaceRoutes = require("./routes/workspace");
const groupRoutes = require("./routes/groups");
const expenseRoutes = require("./routes/expenses");
const allExpensesRoutes = require("./routes/allExpenses");
const { ensurePrimaryUser } = require("./middleware/auth");

const app = express();

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);
app.use(express.json());

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    app: "Hisabify",
    tagline: "Split Smart. Stay Sorted.",
    developer: "Deepak Gupta",
    db: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  });
});

// Core auth-free API routes
app.use("/api", workspaceRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/groups", expenseRoutes);
app.use("/api/expenses", allExpensesRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error("[Hisabify API Error]", err.message);
  res.status(err.status || 500).json({ message: err.message || "Internal server error" });
});

// Connect to MongoDB & ensure default primary user profile exists
connectDB().then(() => {
  ensurePrimaryUser().catch((err) => console.error("Workspace init error:", err.message));
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins.length ? allowedOrigins : "*",
    credentials: true,
  },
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
      io.to(groupId).emit("group:presence", Array.from(presence.get(groupId).values()));
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Hisabify API running on port ${PORT}`));
