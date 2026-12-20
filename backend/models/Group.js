const mongoose = require("mongoose");

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    icon: { type: String, default: "users" },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    currency: {
      type: String,
      enum: ["INR", "USD", "EUR", "GBP"],
      default: "INR",
    },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Group", groupSchema);
