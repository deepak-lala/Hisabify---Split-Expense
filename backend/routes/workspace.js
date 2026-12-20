const express = require("express");
const User = require("../models/User");
const Group = require("../models/Group");
const Expense = require("../models/Expense");
const Settlement = require("../models/Settlement");
const { ensurePrimaryUser } = require("../middleware/auth");
const {
  CANONICAL_CATEGORIES,
  normalizeCategory,
  toCents,
  fromCents,
  calculateBalances,
  simplifyDebts,
} = require("../utils/settleUp");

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

// Full dashboard & workspace summary in one call
router.get("/workspace", async (req, res) => {
  try {
    const primary = await ensurePrimaryUser();
    const participants = await User.find()
      .select("name email color isPrimary isDemo defaultCurrency")
      .sort({ isPrimary: -1, createdAt: 1 });

    const groups = await Group.find()
      .populate("members", "name email color isPrimary isDemo")
      .sort({ createdAt: -1 });

    const expenses = await Expense.find()
      .populate("paidBy", "name email color isPrimary isDemo")
      .populate("group", "name currency icon isDemo")
      .populate("splitAmong", "name color isPrimary")
      .populate("splitDetails.user", "name color isPrimary")
      .sort({ date: -1, createdAt: -1 });

    const settlements = await Settlement.find()
      .populate("from", "name color email isPrimary")
      .populate("to", "name color email isPrimary")
      .populate("group", "name currency icon isDemo")
      .sort({ date: -1, createdAt: -1 });

    const primaryId = primary._id.toString();

    // Per-group summaries
    const groupSummaries = groups.map((g) => {
      const gId = g._id.toString();
      const gExpenses = expenses.filter((e) => (e.group?._id || e.group)?.toString() === gId);
      const gSettlements = settlements.filter((s) => (s.group?._id || s.group)?.toString() === gId);
      const balances = calculateBalances(g.members, gExpenses, gSettlements);
      const transactions = simplifyDebts(balances);
      const totalCents = gExpenses.reduce((sum, e) => sum + toCents(e.amount), 0);

      return {
        ...g.toObject(),
        totalSpent: fromCents(totalCents),
        expenseCount: gExpenses.length,
        userBalance: balances[primaryId] || 0,
        pendingTransactions: transactions,
      };
    });

    // Global balances across all groups
    const globalBalances = calculateBalances(participants, expenses, settlements);
    const globalSettlements = simplifyDebts(globalBalances);

    const totalExpensesCents = expenses.reduce((sum, e) => sum + toCents(e.amount), 0);
    let youOweCents = 0;
    let youAreOwedCents = 0;
    const netBalanceCents = toCents(globalBalances[primaryId] || 0);

    groupSummaries.forEach((gs) => {
      const balCents = toCents(gs.userBalance);
      if (balCents > 0) youAreOwedCents += balCents;
      else if (balCents < 0) youOweCents += -balCents;
    });

    // Category breakdown
    const categoryCents = {};
    CANONICAL_CATEGORIES.forEach((c) => (categoryCents[c] = 0));
    expenses.forEach((e) => {
      const cat = normalizeCategory(e.category);
      categoryCents[cat] = (categoryCents[cat] || 0) + toCents(e.amount);
    });
    const categories = {};
    Object.entries(categoryCents).forEach(([k, v]) => (categories[k] = fromCents(v)));

    // Monthly spending (last 6 months)
    const now = new Date();
    const monthlyMap = {};
    const monthOrder = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleString("en-IN", { month: "short" });
      monthlyMap[key] = { key, label, totalCents: 0, count: 0 };
      monthOrder.push(key);
    }
    expenses.forEach((e) => {
      const d = new Date(e.date || e.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (monthlyMap[key]) {
        monthlyMap[key].totalCents += toCents(e.amount);
        monthlyMap[key].count += 1;
      }
    });
    const monthly = monthOrder.map((k) => ({
      key: k,
      label: monthlyMap[k].label,
      total: fromCents(monthlyMap[k].totalCents),
      count: monthlyMap[k].count,
    }));

    const hasDemoData =
      groups.some((g) => g.isDemo) ||
      expenses.some((e) => e.isDemo) ||
      participants.some((p) => p.isDemo);

    res.json({
      primaryUser: {
        _id: primary._id,
        id: primary._id.toString(),
        name: primary.name,
        email: primary.email,
        color: primary.color,
        defaultCurrency: primary.defaultCurrency || "INR",
      },
      participants,
      groups: groupSummaries,
      expenses,
      settlements,
      globalBalances,
      globalSettlements,
      categories,
      monthly,
      hasDemoData,
      stats: {
        totalExpenses: fromCents(totalExpensesCents),
        youOwe: fromCents(youOweCents),
        youAreOwed: fromCents(youAreOwedCents),
        netBalance: fromCents(netBalanceCents),
        groupCount: groups.length,
        expenseCount: expenses.length,
        participantCount: participants.length,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update primary workspace user profile (name / defaultCurrency / color)
router.put("/workspace/profile", async (req, res) => {
  try {
    const primary = await ensurePrimaryUser();
    const { name, defaultCurrency, color, email } = req.body;
    if (name && name.trim()) primary.name = name.trim();
    if (defaultCurrency && ["INR", "USD", "EUR", "GBP"].includes(defaultCurrency)) {
      primary.defaultCurrency = defaultCurrency;
    }
    if (color) primary.color = color;
    if (typeof email === "string") primary.email = email.trim() || undefined;
    await primary.save();
    res.json({
      _id: primary._id,
      id: primary._id.toString(),
      name: primary.name,
      email: primary.email,
      color: primary.color,
      defaultCurrency: primary.defaultCurrency,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Participants CRUD
router.get("/participants", async (req, res) => {
  const participants = await User.find()
    .select("name email color isPrimary isDemo defaultCurrency")
    .sort({ isPrimary: -1, createdAt: 1 });
  res.json(participants);
});

router.post("/participants", async (req, res) => {
  try {
    const { name, email, color } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Participant name is required" });
    }
    const existingCount = await User.countDocuments();
    const participant = await User.create({
      name: name.trim(),
      email: email ? email.trim().toLowerCase() : undefined,
      color: color || PALETTE[existingCount % PALETTE.length],
      isPrimary: false,
      isDemo: false,
    });
    res.status(201).json(participant);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Unified activity feed
router.get("/activity", async (req, res) => {
  try {
    const expenses = await Expense.find()
      .populate("paidBy", "name color")
      .populate("group", "name currency")
      .sort({ createdAt: -1 })
      .limit(100);

    const settlements = await Settlement.find()
      .populate("from", "name color")
      .populate("to", "name color")
      .populate("group", "name currency")
      .sort({ createdAt: -1 })
      .limit(100);

    const groups = await Group.find().sort({ createdAt: -1 }).limit(50);

    const items = [
      ...expenses.map((e) => ({
        _id: `exp-${e._id}`,
        type: "expense",
        title: e.description,
        amount: e.amount,
        category: normalizeCategory(e.category),
        currency: e.group?.currency || "INR",
        groupId: e.group?._id,
        groupName: e.group?.name || "Group",
        actorName: e.paidBy?.name || "Someone",
        actorColor: e.paidBy?.color || "#6D28D9",
        date: e.date || e.createdAt,
        createdAt: e.createdAt,
        isDemo: e.isDemo,
        rawId: e._id,
      })),
      ...settlements.map((s) => ({
        _id: `set-${s._id}`,
        type: "settlement",
        title: `${s.from?.name || "Someone"} settled up with ${s.to?.name || "Someone"}`,
        amount: s.amount,
        method: s.method || "UPI",
        currency: s.group?.currency || "INR",
        groupId: s.group?._id,
        groupName: s.group?.name || "Group",
        actorName: s.from?.name || "Someone",
        actorColor: "#10B981",
        date: s.date || s.createdAt,
        createdAt: s.createdAt,
        isDemo: s.isDemo,
        rawId: s._id,
      })),
      ...groups.map((g) => ({
        _id: `grp-${g._id}`,
        type: "group",
        title: `Group "${g.name}" created`,
        currency: g.currency || "INR",
        groupId: g._id,
        groupName: g.name,
        actorName: "Hisabify",
        actorColor: "#4F46E5",
        date: g.createdAt,
        createdAt: g.createdAt,
        isDemo: g.isDemo,
        rawId: g._id,
      })),
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(items);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Seed clearly marked demo data (optional, 1-click from UI)
router.post("/workspace/seed-demo", async (req, res) => {
  try {
    const primary = await ensurePrimaryUser();
    const existingDemo = await Group.countDocuments({ isDemo: true });
    if (existingDemo > 0) {
      return res.status(200).json({ message: "Demo data already loaded" });
    }

    const [aarav, priya, rohan, ananya] = await User.insertMany([
      { name: "Aarav Mehta", color: "#4F46E5", isDemo: true },
      { name: "Priya Sharma", color: "#EC4899", isDemo: true },
      { name: "Rohan Verma", color: "#10B981", isDemo: true },
      { name: "Ananya Nair", color: "#F59E0B", isDemo: true },
    ]);

    const goa = await Group.create({
      name: "Goa Weekend Trip",
      description: "Beach house, flights, scooters & seafood",
      icon: "plane",
      currency: "INR",
      owner: primary._id,
      members: [primary._id, aarav._id, priya._id, rohan._id],
      isDemo: true,
    });

    const flat = await Group.create({
      name: "Flat 402 Roommates",
      description: "Monthly rent, WiFi, groceries & utilities",
      icon: "home",
      currency: "INR",
      owner: primary._id,
      members: [primary._id, aarav._id, ananya._id],
      isDemo: true,
    });

    const dinner = await Group.create({
      name: "Sunday Dinner Club",
      description: "Weekend cafés, desserts & movie nights",
      icon: "utensils",
      currency: "INR",
      owner: primary._id,
      members: [primary._id, priya._id, rohan._id, ananya._id],
      isDemo: true,
    });

    const daysAgo = (n) => new Date(Date.now() - n * 86400000);

    await Expense.insertMany([
      {
        group: goa._id,
        description: "Villa booking at Anjuna",
        amount: 16000,
        paidBy: primary._id,
        category: "Travel",
        splitType: "EQUAL",
        splitAmong: [primary._id, aarav._id, priya._id, rohan._id],
        date: daysAgo(12),
        isDemo: true,
      },
      {
        group: goa._id,
        description: "Beach shack seafood dinner",
        amount: 4200,
        paidBy: aarav._id,
        category: "Food",
        splitType: "EQUAL",
        splitAmong: [primary._id, aarav._id, priya._id, rohan._id],
        date: daysAgo(10),
        isDemo: true,
      },
      {
        group: goa._id,
        description: "Scooter rentals (3 days)",
        amount: 2400,
        paidBy: priya._id,
        category: "Travel",
        splitType: "PERCENTAGE",
        splitDetails: [
          { user: primary._id, percentage: 25 },
          { user: aarav._id, percentage: 25 },
          { user: priya._id, percentage: 25 },
          { user: rohan._id, percentage: 25 },
        ],
        date: daysAgo(9),
        isDemo: true,
      },
      {
        group: flat._id,
        description: "Monthly apartment rent",
        amount: 36000,
        paidBy: primary._id,
        category: "Rent",
        splitType: "EXACT",
        splitDetails: [
          { user: primary._id, amount: 14000 },
          { user: aarav._id, amount: 11000 },
          { user: ananya._id, amount: 11000 },
        ],
        date: daysAgo(28),
        isDemo: true,
      },
      {
        group: flat._id,
        description: "BigBasket monthly groceries",
        amount: 4850,
        paidBy: ananya._id,
        category: "Groceries",
        splitType: "EQUAL",
        splitAmong: [primary._id, aarav._id, ananya._id],
        date: daysAgo(15),
        isDemo: true,
      },
      {
        group: flat._id,
        description: "Electricity & fiber broadband",
        amount: 3150,
        paidBy: aarav._id,
        category: "Others",
        splitType: "EQUAL",
        splitAmong: [primary._id, aarav._id, ananya._id],
        date: daysAgo(45),
        isDemo: true,
      },
      {
        group: dinner._id,
        description: "Bandra rooftop brunch",
        amount: 3200,
        paidBy: rohan._id,
        category: "Food",
        splitType: "SHARES",
        splitDetails: [
          { user: primary._id, shares: 1 },
          { user: priya._id, shares: 1 },
          { user: rohan._id, shares: 1 },
          { user: ananya._id, shares: 1 },
        ],
        date: daysAgo(4),
        isDemo: true,
      },
      {
        group: dinner._id,
        description: "IMAX movie tickets & popcorn",
        amount: 2200,
        paidBy: primary._id,
        category: "Entertainment",
        splitType: "EQUAL",
        splitAmong: [primary._id, priya._id, rohan._id, ananya._id],
        date: daysAgo(62),
        isDemo: true,
      },
      {
        group: dinner._id,
        description: "Group gift for birthday",
        amount: 2800,
        paidBy: priya._id,
        category: "Shopping",
        splitType: "EQUAL",
        splitAmong: [primary._id, priya._id, rohan._id, ananya._id],
        date: daysAgo(90),
        isDemo: true,
      },
    ]);

    await Settlement.create({
      group: goa._id,
      from: rohan._id,
      to: primary._id,
      amount: 3000,
      method: "UPI",
      note: "Partial settlement via GPay",
      date: daysAgo(5),
      isDemo: true,
    });

    res.status(201).json({ message: "Demo data created successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Remove all clearly marked demo data without touching user records
router.delete("/workspace/demo", async (req, res) => {
  try {
    await Expense.deleteMany({ isDemo: true });
    await Settlement.deleteMany({ isDemo: true });
    await Group.deleteMany({ isDemo: true });
    await User.deleteMany({ isDemo: true, isPrimary: { $ne: true } });
    res.json({ message: "Demo data cleared" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
