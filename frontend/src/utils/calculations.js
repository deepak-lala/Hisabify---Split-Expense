/**
 * Hisabify — Exact frontend calculation & debt-simplification engine.
 * Mirrors backend/utils/settleUp.js with integer paise/cents math so every
 * split sums strictly to the expense total with zero floating-point drift.
 */

export const CANONICAL_CATEGORIES = [
  "Food",
  "Travel",
  "Shopping",
  "Rent",
  "Groceries",
  "Entertainment",
  "Others",
];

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

export function normalizeCategory(cat) {
  return CATEGORY_MAP[cat] || "Others";
}

export function toCents(amount) {
  return Math.round((Number(amount) || 0) * 100);
}

export function fromCents(cents) {
  const v = Math.round(cents) / 100;
  return Object.is(v, -0) ? 0 : v;
}

export function getId(entity) {
  if (!entity) return "";
  return (entity._id || entity.id || entity).toString();
}

export function computeExpenseSharesInCents(expense, fallbackMembers = []) {
  const totalCents = toCents(expense.amount);
  const splitType = expense.splitType || "EQUAL";
  const result = {};

  if (splitType === "EXACT" && Array.isArray(expense.splitDetails) && expense.splitDetails.length > 0) {
    let assigned = 0;
    expense.splitDetails.forEach((d) => {
      const uid = getId(d.user);
      if (!uid) return;
      const cents = toCents(d.amount);
      result[uid] = (result[uid] || 0) + cents;
      assigned += cents;
    });
    const diff = totalCents - assigned;
    if (diff !== 0 && Math.abs(diff) <= expense.splitDetails.length) {
      const firstId = getId(expense.splitDetails[0].user);
      if (firstId) result[firstId] = (result[firstId] || 0) + diff;
    }
    return result;
  }

  if (splitType === "PERCENTAGE" && Array.isArray(expense.splitDetails) && expense.splitDetails.length > 0) {
    const items = expense.splitDetails
      .map((d) => {
        const uid = getId(d.user);
        const pct = Number(d.percentage) || 0;
        const exact = (totalCents * pct) / 100;
        const floored = Math.floor(exact);
        return { uid, floored, remainder: exact - floored, pct };
      })
      .filter((x) => x.uid && x.pct >= 0);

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

  if (splitType === "SHARES" && Array.isArray(expense.splitDetails) && expense.splitDetails.length > 0) {
    const valid = expense.splitDetails
      .map((d) => ({
        uid: getId(d.user),
        shares: Math.max(0, Number(d.shares) || 0),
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

  const rawParticipants =
    Array.isArray(expense.splitAmong) && expense.splitAmong.length > 0
      ? expense.splitAmong
      : fallbackMembers;
  const ids = [...new Set(rawParticipants.map(getId).filter(Boolean))];
  if (ids.length === 0) return result;

  const base = Math.floor(totalCents / ids.length);
  let rem = totalCents - base * ids.length;
  ids.forEach((uid) => {
    result[uid] = (result[uid] || 0) + base + (rem > 0 ? 1 : 0);
    if (rem > 0) rem -= 1;
  });
  return result;
}

export function computeExpenseShares(expense, fallbackMembers = []) {
  const centsMap = computeExpenseSharesInCents(expense, fallbackMembers);
  const out = {};
  Object.entries(centsMap).forEach(([k, v]) => (out[k] = fromCents(v)));
  return out;
}

export function calculateBalances(members, expenses, settlements = []) {
  const balCents = {};
  (members || []).forEach((m) => {
    const id = getId(m);
    if (id) balCents[id] = 0;
  });

  (expenses || []).forEach((exp) => {
    const payerId = getId(exp.paidBy);
    if (payerId) balCents[payerId] = (balCents[payerId] || 0) + toCents(exp.amount);
    const shares = computeExpenseSharesInCents(exp, members);
    Object.entries(shares).forEach(([uid, shareCents]) => {
      balCents[uid] = (balCents[uid] || 0) - shareCents;
    });
  });

  (settlements || []).forEach((s) => {
    const fromId = getId(s.from);
    const toId = getId(s.to);
    const cents = toCents(s.amount);
    if (fromId) balCents[fromId] = (balCents[fromId] || 0) + cents;
    if (toId) balCents[toId] = (balCents[toId] || 0) - cents;
  });

  const out = {};
  Object.entries(balCents).forEach(([k, v]) => (out[k] = fromCents(v)));
  return out;
}

export function simplifyDebts(balances) {
  const creditors = [];
  const debtors = [];

  Object.entries(balances || {}).forEach(([userId, amount]) => {
    const cents = toCents(amount);
    if (cents > 0) creditors.push({ userId, cents });
    else if (cents < 0) debtors.push({ userId, cents: -cents });
  });

  creditors.sort((a, b) => b.cents - a.cents);
  debtors.sort((a, b) => b.cents - a.cents);

  const txns = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const settled = Math.min(d.cents, c.cents);
    if (settled > 0) {
      txns.push({ from: d.userId, to: c.userId, amount: fromCents(settled) });
    }
    d.cents -= settled;
    c.cents -= settled;
    if (d.cents === 0) i++;
    if (c.cents === 0) j++;
  }
  return txns;
}

export function exportExpensesToCSV(expenses, participantsMap = {}, groupsMap = {}) {
  const headers = ["Date", "Description", "Category", "Group", "Paid By", "Amount", "Currency", "Split Type", "Notes"];
  const rows = expenses.map((e) => {
    const grp = typeof e.group === "object" ? e.group : groupsMap[getId(e.group)];
    const payer = typeof e.paidBy === "object" ? e.paidBy : participantsMap[getId(e.paidBy)];
    return [
      new Date(e.date || e.createdAt).toISOString().slice(0, 10),
      `"${String(e.description || "").replace(/"/g, '""')}"`,
      normalizeCategory(e.category),
      `"${String(grp?.name || "").replace(/"/g, '""')}"`,
      `"${String(payer?.name || "").replace(/"/g, '""')}"`,
      Number(e.amount || 0).toFixed(2),
      grp?.currency || "INR",
      e.splitType || "EQUAL",
      `"${String(e.notes || "").replace(/"/g, '""')}"`,
    ].join(",");
  });

  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `hisabify-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
