const express = require("express");
const mongoose = require("mongoose");
const Group = require("../models/Group");
const User = require("../models/User");
const Expense = require("../models/Expense");
const Settlement = require("../models/Settlement");
const auth = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");
const { validateBody, groupSchema } = require("../middleware/validation");
const { calculateBalances, simplifyDebts, toCents, fromCents } = require("../utils/settleUp");

const router = express.Router();

const PALETTE = [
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

function emitWorkspaceUpdate(req, type, payload = {}) {
  const io = req.app.get("io");
  if (io) io.emit("workspace:updated", { type, ...payload });
}

// List all groups enriched with total spend & balance
router.get(
  "/",
  auth,
  asyncHandler(async (req, res) => {
    const groups = await Group.find()
      .populate("members", "name email color isPrimary isDemo")
      .sort({ createdAt: -1 });

    const expenses = await Expense.find();
    const settlements = await Settlement.find();

    const enriched = groups.map((g) => {
      const gId = g._id.toString();
      const gExpenses = expenses.filter((e) => e.group.toString() === gId);
      const gSettlements = settlements.filter((s) => s.group.toString() === gId);
      const balances = calculateBalances(g.members, gExpenses, gSettlements);
      const totalSpent = fromCents(gExpenses.reduce((sum, e) => sum + toCents(e.amount), 0));

      return {
        ...g.toObject(),
        totalSpent,
        expenseCount: gExpenses.length,
        userBalance: balances[req.userId] || 0,
        pendingTransactions: simplifyDebts(balances),
      };
    });

    res.json(enriched);
  })
);

// Create group (accepts existing memberIds and/or newMembers names)
router.post(
  "/",
  auth,
  validateBody(groupSchema),
  asyncHandler(async (req, res) => {
    const { name, description, icon, currency, memberIds = [], newMembers = [], isDemo = false } = req.body;

    const validMemberIds = memberIds.filter((id) => mongoose.isValidObjectId(id)).map(String);
    const finalMemberIds = new Set([req.userId, ...validMemberIds]);
    let existingCount = await User.countDocuments();

    for (const rawName of newMembers) {
      const trimmed = (rawName || "").trim();
      if (!trimmed) continue;
      let user = await User.findOne({
        name: new RegExp(`^${trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      });
      if (!user) {
        user = await User.create({
          name: trimmed,
          color: PALETTE[existingCount % PALETTE.length],
          isDemo,
        });
        existingCount += 1;
      }
      finalMemberIds.add(user._id.toString());
    }

    const group = await Group.create({
      name,
      description,
      icon,
      currency: currency || "INR",
      owner: req.userId,
      members: Array.from(finalMemberIds),
      isDemo,
    });

    const populated = await group.populate("members", "name email color isPrimary isDemo");
    emitWorkspaceUpdate(req, "group:created", { groupId: group._id.toString(), name: group.name });
    res.status(201).json({
      ...populated.toObject(),
      totalSpent: 0,
      expenseCount: 0,
      userBalance: 0,
      pendingTransactions: [],
    });
  })
);

router.get(
  "/:id",
  auth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid group ID" });
    }
    const group = await Group.findById(req.params.id).populate("members", "name email color isPrimary isDemo");
    if (!group) return res.status(404).json({ message: "Group not found" });
    res.json(group);
  })
);

router.put(
  "/:id",
  auth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid group ID" });
    }
    const { name, description, icon, currency } = req.body;
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: "Group not found" });

    if (name && name.trim()) group.name = name.trim();
    if (typeof description === "string") group.description = description.trim();
    if (icon) group.icon = icon;
    if (currency && ["INR", "USD", "EUR", "GBP"].includes(currency)) group.currency = currency;

    await group.save();
    const populated = await group.populate("members", "name email color isPrimary isDemo");
    emitWorkspaceUpdate(req, "group:updated", { groupId: group._id.toString() });
    res.json(populated);
  })
);

router.delete(
  "/:id",
  auth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid group ID" });
    }
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: "Group not found" });

    await Expense.deleteMany({ group: group._id });
    await Settlement.deleteMany({ group: group._id });
    await group.deleteOne();

    emitWorkspaceUpdate(req, "group:deleted", { groupId: req.params.id });
    res.json({ message: "Group deleted" });
  })
);

// Add member by name (optional email) OR existing userId
router.post(
  "/:id/members",
  auth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid group ID" });
    }
    const { name, email, userId, color } = req.body;
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: "Group not found" });

    let user = null;
    if (userId && mongoose.isValidObjectId(userId)) {
      user = await User.findById(userId);
    } else if (email && email.trim()) {
      user = await User.findOne({ email: email.trim().toLowerCase() });
    }
    if (!user && name && name.trim()) {
      user = await User.findOne({
        name: new RegExp(`^${name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      });
    }
    if (!user) {
      if (!name || !name.trim()) {
        return res.status(400).json({ message: "Please provide a participant name" });
      }
      const count = await User.countDocuments();
      user = await User.create({
        name: name.trim(),
        email: email ? email.trim().toLowerCase() : undefined,
        color: color || PALETTE[count % PALETTE.length],
      });
    }

    const alreadyMember = group.members.some((m) => m.toString() === user._id.toString());
    if (!alreadyMember) {
      group.members.push(user._id);
      await group.save();
    }

    const populated = await group.populate("members", "name email color isPrimary isDemo");
    emitWorkspaceUpdate(req, "group:updated", { groupId: group._id.toString() });
    res.json(populated);
  })
);

router.delete(
  "/:id/members/:memberId",
  auth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.memberId)) {
      return res.status(400).json({ message: "Invalid group or member ID" });
    }
    const group = await Group.findById(req.params.id);
    if (!group) return res.status(404).json({ message: "Group not found" });

    const { memberId } = req.params;
    if (group.members.length <= 1) {
      return res.status(400).json({ message: "A group must have at least one participant" });
    }

    const expenses = await Expense.find({ group: group._id });
    const settlements = await Settlement.find({ group: group._id });
    const balances = calculateBalances(group.members, expenses, settlements);
    if (Math.abs(balances[memberId] || 0) > 0.01) {
      return res.status(400).json({
        message: "Settle this participant's balance to ₹0 before removing them from the group",
      });
    }

    group.members = group.members.filter((m) => m.toString() !== memberId);
    await group.save();
    const populated = await group.populate("members", "name email color isPrimary isDemo");
    emitWorkspaceUpdate(req, "group:updated", { groupId: group._id.toString() });
    res.json(populated);
  })
);

module.exports = router;
