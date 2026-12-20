const mongoose = require("mongoose");

let listenersRegistered = false;

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri || !mongoUri.trim()) {
    console.warn(
      "[Hisabify DB] MONGO_URI is not set. Set MONGO_URI in backend/.env or your hosting environment variables."
    );
    return false;
  }

  if (!listenersRegistered) {
    listenersRegistered = true;
    mongoose.connection.on("connected", () => {
      console.log("[Hisabify DB] MongoDB connected");
    });
    mongoose.connection.on("error", (err) => {
      console.error("[Hisabify DB] MongoDB error:", err.message);
    });
    mongoose.connection.on("disconnected", () => {
      console.warn("[Hisabify DB] MongoDB disconnected");
    });
  }

  try {
    await mongoose.connect(mongoUri.trim(), {
      serverSelectionTimeoutMS: 8000,
    });
    return true;
  } catch (err) {
    console.error("[Hisabify DB] MongoDB connection failed:", err.message);
    return false;
  }
};

function requireDB(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      message: "Database is not connected. Verify MONGO_URI and MongoDB Atlas network access.",
      db: "disconnected",
    });
  }
  next();
}

module.exports = connectDB;
module.exports.requireDB = requireDB;
