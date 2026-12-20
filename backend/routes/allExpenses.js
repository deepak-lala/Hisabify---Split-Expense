const express = require("express");
const Expense = require("../models/Expense");
const auth = require("../middleware/auth");
const { normalizeCategory } = require("../utils/settleUp");

const router = express.Router();

// Search & filter expenses across all groups
router.get("/", auth, async (req, res) => {
  try {
    const { search, groupId, category, fromDate, toDate, sort = "newest" } = req.query;
    const filter = {};

    if (groupId && groupId !== "ALL") filter.group = groupId;
    if (category && category !== "ALL") {
      if (category === "Travel") filter.category = { $in: ["Travel", "Transport"] };
      else if (category === "Rent") filter.category = { $in: ["Rent", "Housing"] };
      else if (category === "Others") filter.category = { $in: ["Others", "General"] };
      else filter.category = category;
    }
    if (fromDate || toDate) {
      filter.date = {};
      if (fromDate) filter.date.$gte = new Date(fromDate);
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        filter.date.$lte = end;
      }
    }
    if (search && search.trim()) {
      const q = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [{ description: new RegExp(q, "i") }, { notes: new RegExp(q, "i") }];
    }

    const sortMap = {
      newest: { date: -1, createdAt: -1 },
      oldest: { date: 1, createdAt: 1 },
      highest: { amount: -1 },
      lowest: { amount: 1 },
    };

    const expenses = await Expense.find(filter)
      .populate("paidBy", "name color email isPrimary")
      .populate("group", "name currency icon isDemo")
      .populate("splitAmong", "name color isPrimary")
      .populate("splitDetails.user", "name color isPrimary")
      .sort(sortMap[sort] || sortMap.newest);

    res.json(
      expenses.map((e) => ({
        ...e.toObject(),
        category: normalizeCategory(e.category),
      }))
    );
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
