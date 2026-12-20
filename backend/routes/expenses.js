const express = require("express");
const mongoose = require("mongoose");
const Group = require("../models/Group");
const Expense = require("../models/Expense");
const Settlement = require("../models/Settlement");
const auth = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { validateBody, expenseSchema, settlementSchema } = require("../middleware/validation");
const {
  CANONICAL_CATEGORIES,
  normalizeCategory,
  toCents,
  fromCents,
  calculateBalances,
  simplifyDebts,
  computeExpenseShares,
} = require("../utils/settleUp");
const { sendPaymentReceivedEmail, sendExpenseAddedEmail } = require("../utils/email");

const router = express.Router();

const CURRENCY_SYMBOLS = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

function validateSplitMath(payload) {
  const { amount, splitType, splitDetails } = payload;
  const totalCents = toCents(amount);

  if (splitType === "EXACT") {
    if (!Array.isArray(splitDetails) || splitDetails.length === 0) {
      return "Please enter exact amounts for participants";
    }
    const sumCents = splitDetails.reduce((s, d) => s + toCents(d.amount), 0);
    if (Math.abs(sumCents - totalCents) > 1) {
      return `Exact amounts must sum to ${fromCents(totalCents).toFixed(2)} (currently ${fromCents(sumCents).toFixed(2)})`;
    }
  } else if (splitType === "PERCENTAGE") {
    if (!Array.isArray(splitDetails) || splitDetails.length === 0) {
      return "Please enter percentage shares for participants";
    }
    const sumPct = splitDetails.reduce((s, d) => s + (Number(d.percentage) || 0), 0);
    if (Math.abs(sumPct - 100) > 0.01) {
      return `Percentages must sum to 100% (currently ${sumPct.toFixed(2)}%)`;
    }
  } else if (splitType === "SHARES") {
    if (!Array.isArray(splitDetails) || splitDetails.length === 0) {
      return "Please enter shares for participants";
    }
    const sumShares = splitDetails.reduce((s, d) => s + (Number(d.shares) || 0), 0);
    if (sumShares <= 0) {
      return "Total shares must be greater than 0";
    }
  }
  return null;
}

// Get group summary with balances, simplified debts, category breakdown, and expenses
router.get(
  "/:groupId/summary",
  auth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.groupId)) {
      return res.status(400).json({ message: "Invalid group ID" });
    }
    const group = await Group.findById(req.params.groupId).populate(
      "members",
      "name email color isPrimary isDemo"
    );
    if (!group) return res.status(404).json({ message: "Group not found" });

    const expenses = await Expense.find({ group: group._id })
      .populate("paidBy", "name email color isPrimary")
      .populate("splitAmong", "name color isPrimary")
      .populate("splitDetails.user", "name color isPrimary")
      .sort({ date: -1, createdAt: -1 });

    const settlements = await Settlement.find({ group: group._id })
      .populate("from", "name color email isPrimary")
      .populate("to", "name color email isPrimary")
      .sort({ date: -1, createdAt: -1 });

    const balances = calculateBalances(group.members, expenses, settlements);
    const transactions = simplifyDebts(balances);

    const categoryCents = {};
    CANONICAL_CATEGORIES.forEach((c) => (categoryCents[c] = 0));
    expenses.forEach((exp) => {
      const cat = normalizeCategory(exp.category);
      categoryCents[cat] = (categoryCents[cat] || 0) + toCents(exp.amount);
    });
    const categories = {};
    Object.entries(categoryCents).forEach(([k, v]) => (categories[k] = fromCents(v)));

    const totalSpentCents = expenses.reduce((sum, e) => sum + toCents(e.amount), 0);
    const totalSettledCents = settlements.reduce((sum, s) => sum + toCents(s.amount), 0);
    const amountRemainingCents = transactions.reduce((sum, t) => sum + toCents(t.amount), 0);
    const amountToSettleOriginallyCents = amountRemainingCents + totalSettledCents;
    const percentSettled =
      amountToSettleOriginallyCents > 0
        ? Math.round((totalSettledCents / amountToSettleOriginallyCents) * 100)
        : expenses.length > 0
          ? 100
          : 0;

    const enrichedExpenses = expenses.map((e) => ({
      ...e.toObject(),
      category: normalizeCategory(e.category),
      shares: computeExpenseShares(e, group.members),
    }));

    res.json({
      group,
      expenses: enrichedExpenses,
      settlements,
      balances,
      transactions,
      categories,
      stats: {
        totalSpent: fromCents(totalSpentCents),
        totalSettled: fromCents(totalSettledCents),
        amountRemaining: fromCents(amountRemainingCents),
        percentSettled,
        expenseCount: expenses.length,
        memberCount: group.members.length,
        fullySettled: transactions.length === 0 && expenses.length > 0,
      },
    });
  })
);

// Add a new expense
router.post(
  "/:groupId/expenses",
  auth,
  validateBody(expenseSchema),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.groupId)) {
      return res.status(400).json({ message: "Invalid group ID" });
    }
    const { description, amount, paidBy, category, date, notes, splitType, splitAmong, splitDetails, isDemo } =
      req.body;

    const group = await Group.findById(req.params.groupId).populate("members", "name email");
    if (!group) return res.status(404).json({ message: "Group not found" });

    const validationError = validateSplitMath({ amount, splitType, splitDetails });
    if (validationError) return res.status(400).json({ message: validationError });

    const expense = await Expense.create({
      group: req.params.groupId,
      description,
      amount: fromCents(toCents(amount)),
      paidBy,
      category: normalizeCategory(category),
      date: date ? new Date(date) : new Date(),
      notes: notes || "",
      splitType: splitType || "EQUAL",
      splitAmong: splitAmong && splitAmong.length ? splitAmong : group.members.map((m) => m._id),
      splitDetails: splitDetails && splitDetails.length ? splitDetails : undefined,
      isDemo: Boolean(isDemo),
    });

    const populated = await expense.populate([
      { path: "paidBy", select: "name email color isPrimary" },
      { path: "splitAmong", select: "name color isPrimary" },
      { path: "splitDetails.user", select: "name color isPrimary" },
      { path: "group", select: "name currency icon isDemo" },
    ]);

    const io = req.app.get("io");
    if (io) {
      io.to(req.params.groupId).emit("expense:added", populated);
      io.emit("workspace:updated", { type: "expense:added", groupId: req.params.groupId });
    }

    const recipientEmails = group.members
      .filter((m) => m._id.toString() !== paidBy.toString() && m.email)
      .map((m) => m.email);

    if (recipientEmails.length > 0) {
      sendExpenseAddedEmail({
        memberEmails: recipientEmails,
        payerName: populated.paidBy.name,
        description,
        amount: Number(amount),
        groupName: group.name,
        currencySymbol: CURRENCY_SYMBOLS[group.currency] || "₹",
      });
    }

    res.status(201).json(populated);
  })
);

// Edit an expense
router.put(
  "/:groupId/expenses/:expenseId",
  auth,
  validateBody(expenseSchema),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.groupId) || !mongoose.isValidObjectId(req.params.expenseId)) {
      return res.status(400).json({ message: "Invalid group or expense ID" });
    }
    const { description, amount, paidBy, category, date, notes, splitType, splitAmong, splitDetails } = req.body;
    const group = await Group.findById(req.params.groupId).populate("members", "name email");
    if (!group) return res.status(404).json({ message: "Group not found" });

    const validationError = validateSplitMath({ amount, splitType, splitDetails });
    if (validationError) return res.status(400).json({ message: validationError });

    const expense = await Expense.findOne({ _id: req.params.expenseId, group: req.params.groupId });
    if (!expense) return res.status(404).json({ message: "Expense not found" });

    expense.description = description;
    expense.amount = fromCents(toCents(amount));
    expense.paidBy = paidBy;
    expense.category = normalizeCategory(category);
    if (date) expense.date = new Date(date);
    expense.notes = notes || "";
    expense.splitType = splitType || "EQUAL";
    expense.splitAmong = splitAmong && splitAmong.length ? splitAmong : group.members.map((m) => m._id);
    expense.splitDetails = splitDetails && splitDetails.length ? splitDetails : [];
    expense.isDemo = false;

    await expense.save();

    const populated = await expense.populate([
      { path: "paidBy", select: "name email color isPrimary" },
      { path: "splitAmong", select: "name color isPrimary" },
      { path: "splitDetails.user", select: "name color isPrimary" },
      { path: "group", select: "name currency icon isDemo" },
    ]);

    const io = req.app.get("io");
    if (io) {
      io.to(req.params.groupId).emit("expense:updated", populated);
      io.emit("workspace:updated", { type: "expense:updated", groupId: req.params.groupId });
    }

    res.json(populated);
  })
);

// Delete an expense
router.delete(
  "/:groupId/expenses/:expenseId",
  auth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.groupId) || !mongoose.isValidObjectId(req.params.expenseId)) {
      return res.status(400).json({ message: "Invalid group or expense ID" });
    }
    const deleted = await Expense.findOneAndDelete({
      _id: req.params.expenseId,
      group: req.params.groupId,
    });
    if (!deleted) return res.status(404).json({ message: "Expense not found" });

    const io = req.app.get("io");
    if (io) {
      io.to(req.params.groupId).emit("expense:deleted", { expenseId: req.params.expenseId });
      io.emit("workspace:updated", { type: "expense:deleted", groupId: req.params.groupId });
    }

    res.json({ message: "Expense deleted", id: req.params.expenseId });
  })
);

// Record a settlement payment
router.post(
  "/:groupId/settle",
  auth,
  validateBody(settlementSchema),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.groupId)) {
      return res.status(400).json({ message: "Invalid group ID" });
    }
    const { from, to, amount, date, method, note, isDemo } = req.body;
    if (from === to) {
      return res.status(400).json({ message: "Payer and recipient must be different" });
    }

    const settlement = await Settlement.create({
      group: req.params.groupId,
      from,
      to,
      amount: fromCents(toCents(amount)),
      date: date ? new Date(date) : new Date(),
      method: method || "UPI",
      note: note || "",
      isDemo: Boolean(isDemo),
    });

    const populated = await settlement.populate([
      { path: "from", select: "name color email isPrimary" },
      { path: "to", select: "name color email isPrimary" },
      { path: "group", select: "name currency icon isDemo" },
    ]);

    const group = await Group.findById(req.params.groupId).select("name currency");
    const io = req.app.get("io");
    const currencySym = CURRENCY_SYMBOLS[group?.currency] || "₹";

    if (io) {
      io.to(req.params.groupId).emit("settlement:added", populated);
      io.emit("workspace:updated", { type: "settlement:added", groupId: req.params.groupId });
      io.to(`user:${to}`).emit("notification:paymentReceived", {
        fromName: populated.from.name,
        fromColor: populated.from.color,
        amount: populated.amount,
        groupName: group?.name,
        groupId: req.params.groupId,
        currencySymbol: currencySym,
      });
    }

    if (populated.to && populated.to.email) {
      sendPaymentReceivedEmail({
        toEmail: populated.to.email,
        recipientName: populated.to.name,
        payerName: populated.from.name,
        amount: populated.amount,
        groupName: group?.name || "Group",
        currencySymbol: currencySym,
      });
    }

    res.status(201).json(populated);
  })
);

// Undo / delete a settlement
router.delete(
  "/:groupId/settlements/:settlementId",
  auth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.groupId) || !mongoose.isValidObjectId(req.params.settlementId)) {
      return res.status(400).json({ message: "Invalid group or settlement ID" });
    }
    const deleted = await Settlement.findOneAndDelete({
      _id: req.params.settlementId,
      group: req.params.groupId,
    });
    if (!deleted) return res.status(404).json({ message: "Settlement not found" });

    const io = req.app.get("io");
    if (io) {
      io.to(req.params.groupId).emit("settlement:deleted", { settlementId: req.params.settlementId });
      io.emit("workspace:updated", { type: "settlement:deleted", groupId: req.params.groupId });
    }

    res.json({ message: "Settlement deleted" });
  })
);

module.exports = router;
