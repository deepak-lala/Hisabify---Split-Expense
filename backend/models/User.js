const mongoose = require("mongoose");

const DEFAULT_COLORS = [
  "#6D28D9",
  "#4F46E5",
  "#0EA5E9",
  "#10B981",
  "#F59E0B",
  "#EC4899",
  "#8B5CF6",
  "#14B8A6",
  "#F43F5E",
];

function randomColor() {
  return DEFAULT_COLORS[Math.floor(Math.random() * DEFAULT_COLORS.length)];
}

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      default: undefined,
    },
    password: { type: String, default: undefined },
    color: { type: String, default: () => randomColor() },
    isPrimary: { type: Boolean, default: false },
    isDemo: { type: Boolean, default: false },
    defaultCurrency: {
      type: String,
      enum: ["INR", "USD", "EUR", "GBP"],
      default: "INR",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
