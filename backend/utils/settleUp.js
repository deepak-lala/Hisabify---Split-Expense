/**
 * Hisabify — Exact financial calculation & debt-simplification engine.
 * All internal calculations use integer paise/cents (amount * 100) to guarantee
 * zero floating-point drift and ensure participant shares always sum to total.
 */

const CATEGORY_MAP = {
  Food: "Food",
  Travel: "Travel",
  Transport: "Travel",
  Shopping: "Shopping",
  Rent: "Rent",
  Housing: "Rent",
  Groceries: "Groceries",
  Entertainment: "Entertainment",
  Others: "Others",
  General: "Others",
};

const CANONICAL_CATEGORIES = [
  "Food",
  "Travel",
  "Shopping",
  "Rent",
  "Groceries",
  "Entertainment",
  "Others",
];

function normalizeCategory(category) {
  return CATEGORY_MAP[category] || "Others";
}

function toCents(amount) {
  return Math.round((Number(amount) || 0) * 100);
}

function fromCents(cents) {
  const val = Math.round(cents) / 100;
  return Object.is(val, -0) ? 0 : val;
}

function getId(entity) {
  if (!entity) return "";
  return (entity._id || entity.id || entity).toString();
}

/**
 * Compute exact per-user share in integer cents for a single expense.
 * Guarantees sum(shares) === totalCents.
 */
function computeExpenseSharesInCents(expense, fallbackMembers = []) {
  const totalCents = toCents(expense.amount);
  const splitType = expense.splitType || "EQUAL";
  const result = {};

  if (splitType === "EXACT" && Array.isArray(expense.splitDetails) && expense.splitDetails.length > 0) {
    let assigned = 0;
    expense.splitDetails.forEach((detail) => {
      const uid = getId(detail.user);
      if (!uid) return;
      const cents = toCents(detail.amount);
      result[uid] = (result[uid] || 0) + cents;
      assigned += cents;
    });

    // If rounding differs by a tiny amount (<= 1 cent per entry), adjust first non-zero participant
    const diff = totalCents - assigned;
    if (diff !== 0 && Math.abs(diff) <= expense.splitDetails.length) {
      const firstId = getId(expense.splitDetails[0].user);
      if (firstId) result[firstId] = (result[firstId] || 0) + diff;
    }
    return result;
  }

  if (splitType === "PERCENTAGE" && Array.isArray(expense.splitDetails) && expense.splitDetails.length > 0) {
    const items = expense.splitDetails
      .map((detail) => {
        const uid = getId(detail.user);
        const pct = Number(detail.percentage) || 0;
        const exact = (totalCents * pct) / 100;
        const floored = Math.floor(exact);
        return { uid, floored, remainder: exact - floored, pct };
      })
      .filter((x) => x.uid && x.pct >= 0);

    let remainderCents = totalCents - items.reduce((s, x) => s + x.floored, 0);
    // Distribute remaining cents using Largest Remainder Method
    items.sort((a, b) => b.remainder - a.remainder);
    for (let i = 0; i < items.length && remainderCents > 0; i++) {
      items[i].floored += 1;
      remainderCents -= 1;
    }
    items.forEach((item) => {
      result[item.uid] = (result[item.uid] || 0) + item.floored;
    });
    return result;
  }

  if (splitType === "SHARES" && Array.isArray(expense.splitDetails) && expense.splitDetails.length > 0) {
    const valid = expense.splitDetails
      .map((detail) => ({
        uid: getId(detail.user),
        shares: Math.max(0, Number(detail.shares) || 0),
      }))
      .filter((x) => x.uid && x.shares > 0);

    const totalShares = valid.reduce((s, x) => s + x.shares, 0);
    if (totalShares > 0) {
      const items = valid.map((x) => {
        const exact = (totalCents * x.shares) / totalShares;
        const floored = Math.floor(exact);
        return { uid: x.uid, floored, remainder: exact - floored };
      });
      let remainderCents = totalCents - items.reduce((s, x) => s + x.floored, 0);
      items.sort((a, b) => b.remainder - a.remainder);
      for (let i = 0; i < items.length && remainderCents > 0; i++) {
        items[i].floored += 1;
        remainderCents -= 1;
      }
      items.forEach((item) => {
        result[item.uid] = (result[item.uid] || 0) + item.floored;
      });
      return result;
    }
  }

  // Default: EQUAL split with exact cent distribution
  const rawParticipants =
    Array.isArray(expense.splitAmong) && expense.splitAmong.length > 0
      ? expense.splitAmong
      : fallbackMembers;

  const participantIds = [...new Set(rawParticipants.map(getId).filter(Boolean))];
  if (participantIds.length === 0) return result;

  const baseShare = Math.floor(totalCents / participantIds.length);
  let remainder = totalCents - baseShare * participantIds.length;

  participantIds.forEach((uid) => {
    const extra = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder -= 1;
    result[uid] = (result[uid] || 0) + baseShare + extra;
  });

  return result;
}

/**
 * Human-readable per-user share map in currency units (e.g. { userId: 33.34 }).
 */
function computeExpenseShares(expense, fallbackMembers = []) {
  const centsMap = computeExpenseSharesInCents(expense, fallbackMembers);
  const map = {};
  Object.entries(centsMap).forEach(([uid, cents]) => {
    map[uid] = fromCents(cents);
  });
  return map;
}

/**
 * Given expenses and settlements for a group, calculate each member's exact net balance.
 * Positive = owed money, negative = owes money.
 */
function calculateBalances(members, expenses, settlements = []) {
  const balanceCents = {};
  (members || []).forEach((m) => {
    const id = getId(m);
    if (id) balanceCents[id] = 0;
  });

  (expenses || []).forEach((exp) => {
    const payerId = getId(exp.paidBy);
    const totalCents = toCents(exp.amount);
    if (payerId) {
      balanceCents[payerId] = (balanceCents[payerId] || 0) + totalCents;
    }

    const shares = computeExpenseSharesInCents(exp, members);
    Object.entries(shares).forEach(([uid, shareCents]) => {
      balanceCents[uid] = (balanceCents[uid] || 0) - shareCents;
    });
  });

  (settlements || []).forEach((s) => {
    const fromId = getId(s.from);
    const toId = getId(s.to);
    const cents = toCents(s.amount);
    if (fromId) balanceCents[fromId] = (balanceCents[fromId] || 0) + cents;
    if (toId) balanceCents[toId] = (balanceCents[toId] || 0) - cents;
  });

  const balances = {};
  Object.entries(balanceCents).forEach(([uid, cents]) => {
    balances[uid] = fromCents(cents);
  });
  return balances;
}

/**
 * Greedy debt simplification using integer cents.
 * Matches largest debtor with largest creditor until all balances settle.
 */
function simplifyDebts(balances) {
  const creditors = [];
  const debtors = [];

  Object.entries(balances || {}).forEach(([userId, amount]) => {
    const cents = toCents(amount);
    if (cents > 0) creditors.push({ userId, cents });
    else if (cents < 0) debtors.push({ userId, cents: -cents });
  });

  creditors.sort((a, b) => b.cents - a.cents);
  debtors.sort((a, b) => b.cents - a.cents);

  const transactions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settledCents = Math.min(debtor.cents, creditor.cents);

    if (settledCents > 0) {
      transactions.push({
        from: debtor.userId,
        to: creditor.userId,
        amount: fromCents(settledCents),
      });
    }

    debtor.cents -= settledCents;
    creditor.cents -= settledCents;

    if (debtor.cents === 0) i++;
    if (creditor.cents === 0) j++;
  }

  return transactions;
}

module.exports = {
  CANONICAL_CATEGORIES,
  normalizeCategory,
  toCents,
  fromCents,
  computeExpenseShares,
  computeExpenseSharesInCents,
  calculateBalances,
  simplifyDebts,
};
