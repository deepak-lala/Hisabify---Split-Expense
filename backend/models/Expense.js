const mongoose = require("mongoose");

const CATEGORIES = [
  "Food",
  "Travel",
  "Shopping",
  "Rent",
  "Groceries",
  "Entertainment",
  "Others",
  // Legacy categories accepted for backward compatibility
  "Transport",
  "Housing",
  "General",
];

const expenseSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true },
    description: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    category: {
      type: String,
      enum: CATEGORIES,
      default: "Others",
    },
    date: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    splitType: {
      type: String,
      enum: ["EQUAL", "EXACT", "PERCENTAGE", "SHARES"],
      default: "EQUAL",
    },
    // Members this expense is split across (used for EQUAL split)
    splitAmong: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    // Custom split details (used for EXACT, PERCENTAGE, or SHARES splits)
    splitDetails: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        amount: { type: Number },
        percentage: { type: Number },
        shares: { type: Number },
      },
    ],
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Expense", expenseSchema);
