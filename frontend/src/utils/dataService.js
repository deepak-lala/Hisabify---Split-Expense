/**
 * Hisabify Dual-Mode Data Service.
 * - Automatically detects if the Express/MongoDB backend API is running & connected.
 * - When backend is reachable: uses 100% live MongoDB REST APIs.
 * - When backend is unavailable (e.g., frontend-only Vercel preview or no MongoDB):
 *   persists all data transparently in localStorage using the exact same schemas
 *   and exact integer-cent math engine.
 */
import api, { CONFIGURED_API_URL } from "./api";
import {
  CANONICAL_CATEGORIES,
  normalizeCategory,
  toCents,
  fromCents,
  calculateBalances,
  simplifyDebts,
  computeExpenseShares,
  getId,
} from "./calculations";
import { createDemoRecords, PALETTE } from "./demoData";

const STORAGE_KEY = "hisabify_workspace_v2";
const DEMO_DISMISSED_KEY = "hisabify_demo_initialized_v2";

// In-memory fallback in case localStorage is unavailable or blocked (e.g., strict privacy settings)
let memoryFallbackDB = null;

function safeGetItem(key) {
  try {
    return typeof localStorage !== "undefined" ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetItem(key, value) {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(key, value);
  } catch {
    // Fallback to in-memory store when storage is restricted
  }
}

function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function getDefaultPrimary() {
  return {
    _id: "u_you",
    id: "u_you",
    name: "You",
    color: "#6D28D9",
    isPrimary: true,
    defaultCurrency: "INR",
    isDemo: false,
  };
}

function readLocalDB() {
  try {
    const raw = safeGetItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.primaryUser) {
        memoryFallbackDB = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore corrupt storage
  }

  if (memoryFallbackDB && memoryFallbackDB.primaryUser) {
    return memoryFallbackDB;
  }

  const primary = getDefaultPrimary();
  const initialized = safeGetItem(DEMO_DISMISSED_KEY);
  if (!initialized) {
    const demo = createDemoRecords(primary._id);
    const db = {
      primaryUser: primary,
      participants: [primary, ...demo.participants],
      groups: demo.groups,
      expenses: demo.expenses,
      settlements: demo.settlements,
    };
    memoryFallbackDB = db;
    safeSetItem(STORAGE_KEY, JSON.stringify(db));
    safeSetItem(DEMO_DISMISSED_KEY, "1");
    return db;
  }

  const emptyDB = {
    primaryUser: primary,
    participants: [primary],
    groups: [],
    expenses: [],
    settlements: [],
  };
  memoryFallbackDB = emptyDB;
  safeSetItem(STORAGE_KEY, JSON.stringify(emptyDB));
  return emptyDB;
}

function writeLocalDB(db) {
  memoryFallbackDB = db;
  safeSetItem(STORAGE_KEY, JSON.stringify(db));
}

function buildLocalWorkspace() {
  const db = readLocalDB();
  const pMap = {};
  db.participants.forEach((p) => (pMap[p._id] = p));

  const gMap = {};
  db.groups.forEach((g) => (gMap[g._id] = g));

  const primaryId = db.primaryUser._id;

  const populatedExpenses = [...db.expenses]
    .map((e) => ({
      ...e,
      category: normalizeCategory(e.category),
      paidBy: pMap[getId(e.paidBy)] || { _id: getId(e.paidBy), name: "Someone", color: "#64748B" },
      group: gMap[getId(e.group)]
        ? {
            _id: gMap[getId(e.group)]._id,
            name: gMap[getId(e.group)].name,
            currency: gMap[getId(e.group)].currency || "INR",
            icon: gMap[getId(e.group)].icon || "users",
            isDemo: gMap[getId(e.group)].isDemo,
          }
        : { _id: getId(e.group), name: "Group", currency: "INR", icon: "users" },
      splitAmong: (e.splitAmong || []).map((id) => pMap[getId(id)] || { _id: getId(id), name: "Member" }),
      splitDetails: (e.splitDetails || []).map((d) => ({
        ...d,
        user: pMap[getId(d.user)] || { _id: getId(d.user), name: "Member" },
      })),
      shares: computeExpenseShares(
        e,
        gMap[getId(e.group)]?.members || []
      ),
    }))
    .sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));

  const populatedSettlements = [...db.settlements]
    .map((s) => ({
      ...s,
      from: pMap[getId(s.from)] || { _id: getId(s.from), name: "Someone", color: "#64748B" },
      to: pMap[getId(s.to)] || { _id: getId(s.to), name: "Someone", color: "#64748B" },
      group: gMap[getId(s.group)]
        ? {
            _id: gMap[getId(s.group)]._id,
            name: gMap[getId(s.group)].name,
            currency: gMap[getId(s.group)].currency || "INR",
            icon: gMap[getId(s.group)].icon || "users",
            isDemo: gMap[getId(s.group)].isDemo,
          }
        : { _id: getId(s.group), name: "Group", currency: "INR", icon: "users" },
    }))
    .sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));

  const groupSummaries = db.groups
    .map((g) => {
      const members = (g.members || []).map((m) => pMap[getId(m)]).filter(Boolean);
      const gExpenses = db.expenses.filter((e) => getId(e.group) === g._id);
      const gSettlements = db.settlements.filter((s) => getId(s.group) === g._id);
      const balances = calculateBalances(members, gExpenses, gSettlements);
      const pendingTransactions = simplifyDebts(balances);
      const totalCents = gExpenses.reduce((sum, e) => sum + toCents(e.amount), 0);

      return {
        ...g,
        members,
        totalSpent: fromCents(totalCents),
        expenseCount: gExpenses.length,
        userBalance: balances[primaryId] || 0,
        pendingTransactions,
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const globalBalances = calculateBalances(db.participants, db.expenses, db.settlements);
  const globalSettlements = simplifyDebts(globalBalances);

  let youOweCents = 0;
  let youAreOwedCents = 0;
  groupSummaries.forEach((gs) => {
    const c = toCents(gs.userBalance);
    if (c > 0) youAreOwedCents += c;
    else if (c < 0) youOweCents += -c;
  });

  const totalExpensesCents = db.expenses.reduce((sum, e) => sum + toCents(e.amount), 0);
  const categoryCents = {};
  CANONICAL_CATEGORIES.forEach((c) => (categoryCents[c] = 0));
  db.expenses.forEach((e) => {
    const cat = normalizeCategory(e.category);
    categoryCents[cat] = (categoryCents[cat] || 0) + toCents(e.amount);
  });
  const categories = {};
  Object.entries(categoryCents).forEach(([k, v]) => (categories[k] = fromCents(v)));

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
  db.expenses.forEach((e) => {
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
    db.groups.some((g) => g.isDemo) ||
    db.expenses.some((e) => e.isDemo) ||
    db.participants.some((p) => p.isDemo);

  return {
    primaryUser: db.primaryUser,
    participants: db.participants,
    groups: groupSummaries,
    expenses: populatedExpenses,
    settlements: populatedSettlements,
    globalBalances,
    globalSettlements,
    categories,
    monthly,
    hasDemoData,
    stats: {
      totalExpenses: fromCents(totalExpensesCents),
      youOwe: fromCents(youOweCents),
      youAreOwed: fromCents(youAreOwedCents),
      netBalance: fromCents(toCents(globalBalances[primaryId] || 0)),
      groupCount: db.groups.length,
      expenseCount: db.expenses.length,
      participantCount: db.participants.length,
    },
  };
}

function buildLocalGroupSummary(groupId) {
  const ws = buildLocalWorkspace();
  const group = ws.groups.find((g) => g._id === groupId);
  if (!group) throw new Error("Group not found");
  const expenses = ws.expenses.filter((e) => getId(e.group) === groupId);
  const settlements = ws.settlements.filter((s) => getId(s.group) === groupId);
  const balances = calculateBalances(group.members, expenses, settlements);
  const transactions = simplifyDebts(balances);

  const categoryCents = {};
  CANONICAL_CATEGORIES.forEach((c) => (categoryCents[c] = 0));
  expenses.forEach((e) => {
    const cat = normalizeCategory(e.category);
    categoryCents[cat] = (categoryCents[cat] || 0) + toCents(e.amount);
  });
  const categories = {};
  Object.entries(categoryCents).forEach(([k, v]) => (categories[k] = fromCents(v)));

  const totalSpentCents = expenses.reduce((s, e) => s + toCents(e.amount), 0);
  const totalSettledCents = settlements.reduce((s, x) => s + toCents(x.amount), 0);
  const amountRemainingCents = transactions.reduce((s, t) => s + toCents(t.amount), 0);
  const originalCents = amountRemainingCents + totalSettledCents;
  const percentSettled =
    originalCents > 0 ? Math.round((totalSettledCents / originalCents) * 100) : expenses.length > 0 ? 100 : 0;

  return {
    group,
    expenses,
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
  };
}

let mode = "local"; // "api" | "local"
let backendIssue = null; // non-null if VITE_API_URL was set but unreachable or DB disconnected

export async function detectBackendMode() {
  if (!CONFIGURED_API_URL) {
    mode = "local";
    backendIssue = null;
    return mode;
  }
  try {
    const { data } = await api.get("/health", { timeout: 6000 });
    if (data && data.db === "connected") {
      mode = "api";
      backendIssue = null;
    } else {
      mode = "local";
      backendIssue = `Backend reachable, but MongoDB status is "${data?.db || "disconnected"}". Using local browser storage until DB connects.`;
      console.warn("[Hisabify]", backendIssue);
    }
  } catch (err) {
    mode = "local";
    backendIssue = `Could not reach backend API (${CONFIGURED_API_URL}). Using local browser storage.`;
    console.warn("[Hisabify]", backendIssue, err?.message);
  }
  return mode;
}

export function getMode() {
  return mode;
}

export function getBackendIssue() {
  return backendIssue;
}

export const dataService = {
  async loadWorkspace() {
    if (mode === "api") {
      try {
        const { data } = await api.get("/workspace");
        backendIssue = null;
        return { ...data, mode: "api", backendIssue: null };
      } catch (err) {
        mode = "local";
        backendIssue =
          err?.response?.data?.message ||
          "Backend request failed. Falling back to local browser storage.";
        console.warn("[Hisabify] /workspace failed:", backendIssue);
      }
    }
    return { ...buildLocalWorkspace(), mode: "local", backendIssue };
  },

  async updateProfile(payload) {
    if (mode === "api") {
      const { data } = await api.put("/workspace/profile", payload);
      return data;
    }
    const db = readLocalDB();
    db.primaryUser = {
      ...db.primaryUser,
      name: payload.name?.trim() || db.primaryUser.name,
      defaultCurrency: payload.defaultCurrency || db.primaryUser.defaultCurrency,
      color: payload.color || db.primaryUser.color,
    };
    const idx = db.participants.findIndex((p) => p._id === db.primaryUser._id);
    if (idx >= 0) db.participants[idx] = { ...db.participants[idx], ...db.primaryUser };
    writeLocalDB(db);
    return db.primaryUser;
  },

  async createParticipant({ name, email, color }) {
    if (mode === "api") {
      const { data } = await api.post("/participants", { name, email, color });
      return data;
    }
    const db = readLocalDB();
    const trimmed = name.trim();
    const existing = db.participants.find((p) => p.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing;
    const p = {
      _id: uid("u"),
      name: trimmed,
      email: email?.trim() || undefined,
      color: color || PALETTE[db.participants.length % PALETTE.length],
      isPrimary: false,
      isDemo: false,
    };
    db.participants.push(p);
    writeLocalDB(db);
    return p;
  },

  async createGroup({ name, description = "", icon = "users", currency = "INR", memberIds = [], newMembers = [] }) {
    if (mode === "api") {
      const { data } = await api.post("/groups", { name, description, icon, currency, memberIds, newMembers });
      return data;
    }
    const db = readLocalDB();
    const finalIds = new Set([db.primaryUser._id, ...memberIds]);
    newMembers.forEach((raw) => {
      const t = (raw || "").trim();
      if (!t) return;
      let user = db.participants.find((p) => p.name.toLowerCase() === t.toLowerCase());
      if (!user) {
        user = {
          _id: uid("u"),
          name: t,
          color: PALETTE[db.participants.length % PALETTE.length],
          isPrimary: false,
          isDemo: false,
        };
        db.participants.push(user);
      }
      finalIds.add(user._id);
    });

    const group = {
      _id: uid("g"),
      name: name.trim(),
      description: description.trim(),
      icon,
      currency,
      owner: db.primaryUser._id,
      members: Array.from(finalIds),
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
    db.groups.unshift(group);
    writeLocalDB(db);
    return group;
  },

  async updateGroup(groupId, payload) {
    if (mode === "api") {
      const { data } = await api.put(`/groups/${groupId}`, payload);
      return data;
    }
    const db = readLocalDB();
    const g = db.groups.find((x) => x._id === groupId);
    if (!g) throw new Error("Group not found");
    if (payload.name?.trim()) g.name = payload.name.trim();
    if (typeof payload.description === "string") g.description = payload.description.trim();
    if (payload.icon) g.icon = payload.icon;
    if (payload.currency) g.currency = payload.currency;
    writeLocalDB(db);
    return g;
  },

  async deleteGroup(groupId) {
    if (mode === "api") {
      await api.delete(`/groups/${groupId}`);
      return;
    }
    const db = readLocalDB();
    db.groups = db.groups.filter((g) => g._id !== groupId);
    db.expenses = db.expenses.filter((e) => getId(e.group) !== groupId);
    db.settlements = db.settlements.filter((s) => getId(s.group) !== groupId);
    writeLocalDB(db);
  },

  async addMember(groupId, { name, email, userId }) {
    if (mode === "api") {
      const { data } = await api.post(`/groups/${groupId}/members`, { name, email, userId });
      return data;
    }
    const db = readLocalDB();
    const group = db.groups.find((g) => g._id === groupId);
    if (!group) throw new Error("Group not found");

    let user = userId ? db.participants.find((p) => p._id === userId) : null;
    if (!user && name?.trim()) {
      user = db.participants.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
      if (!user) {
        user = {
          _id: uid("u"),
          name: name.trim(),
          email: email?.trim() || undefined,
          color: PALETTE[db.participants.length % PALETTE.length],
          isPrimary: false,
          isDemo: false,
        };
        db.participants.push(user);
      }
    }
    if (!user) throw new Error("Participant name is required");
    if (!group.members.includes(user._id)) {
      group.members.push(user._id);
    }
    writeLocalDB(db);
    return group;
  },

  async removeMember(groupId, memberId) {
    if (mode === "api") {
      const { data } = await api.delete(`/groups/${groupId}/members/${memberId}`);
      return data;
    }
    const db = readLocalDB();
    const group = db.groups.find((g) => g._id === groupId);
    if (!group) throw new Error("Group not found");
    if (group.members.length <= 1) throw new Error("A group must have at least one participant");
    const gExp = db.expenses.filter((e) => getId(e.group) === groupId);
    const gSet = db.settlements.filter((s) => getId(s.group) === groupId);
    const bals = calculateBalances(group.members, gExp, gSet);
    if (Math.abs(bals[memberId] || 0) > 0.01) {
      throw new Error("Settle this participant's balance to ₹0 before removing them");
    }
    group.members = group.members.filter((m) => m !== memberId);
    writeLocalDB(db);
    return group;
  },

  async getGroupSummary(groupId) {
    if (mode === "api") {
      const { data } = await api.get(`/groups/${groupId}/summary`);
      return data;
    }
    return buildLocalGroupSummary(groupId);
  },

  async addExpense(groupId, payload) {
    if (mode === "api") {
      const { data } = await api.post(`/groups/${groupId}/expenses`, payload);
      return data;
    }
    const db = readLocalDB();
    const group = db.groups.find((g) => g._id === groupId);
    if (!group) throw new Error("Group not found");

    const exp = {
      _id: uid("e"),
      group: groupId,
      description: payload.description.trim(),
      amount: fromCents(toCents(payload.amount)),
      paidBy: payload.paidBy,
      category: normalizeCategory(payload.category),
      date: payload.date ? new Date(payload.date).toISOString() : new Date().toISOString(),
      notes: payload.notes || "",
      splitType: payload.splitType || "EQUAL",
      splitAmong: payload.splitAmong?.length ? payload.splitAmong : [...group.members],
      splitDetails: payload.splitDetails || [],
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
    db.expenses.unshift(exp);
    writeLocalDB(db);
    return exp;
  },

  async updateExpense(groupId, expenseId, payload) {
    if (mode === "api") {
      const { data } = await api.put(`/groups/${groupId}/expenses/${expenseId}`, payload);
      return data;
    }
    const db = readLocalDB();
    const idx = db.expenses.findIndex((e) => e._id === expenseId);
    if (idx < 0) throw new Error("Expense not found");
    db.expenses[idx] = {
      ...db.expenses[idx],
      description: payload.description.trim(),
      amount: fromCents(toCents(payload.amount)),
      paidBy: payload.paidBy,
      category: normalizeCategory(payload.category),
      date: payload.date ? new Date(payload.date).toISOString() : db.expenses[idx].date,
      notes: payload.notes || "",
      splitType: payload.splitType || "EQUAL",
      splitAmong: payload.splitAmong || db.expenses[idx].splitAmong,
      splitDetails: payload.splitDetails || [],
      isDemo: false,
    };
    writeLocalDB(db);
    return db.expenses[idx];
  },

  async deleteExpense(groupId, expenseId) {
    if (mode === "api") {
      await api.delete(`/groups/${groupId}/expenses/${expenseId}`);
      return;
    }
    const db = readLocalDB();
    db.expenses = db.expenses.filter((e) => e._id !== expenseId);
    writeLocalDB(db);
  },

  async settleUp(groupId, payload) {
    if (mode === "api") {
      const { data } = await api.post(`/groups/${groupId}/settle`, payload);
      return data;
    }
    const db = readLocalDB();
    const settlement = {
      _id: uid("s"),
      group: groupId,
      from: payload.from,
      to: payload.to,
      amount: fromCents(toCents(payload.amount)),
      method: payload.method || "UPI",
      note: payload.note || "",
      date: payload.date ? new Date(payload.date).toISOString() : new Date().toISOString(),
      createdAt: new Date().toISOString(),
      isDemo: false,
    };
    db.settlements.unshift(settlement);
    writeLocalDB(db);
    return settlement;
  },

  async deleteSettlement(groupId, settlementId) {
    if (mode === "api") {
      await api.delete(`/groups/${groupId}/settlements/${settlementId}`);
      return;
    }
    const db = readLocalDB();
    db.settlements = db.settlements.filter((s) => s._id !== settlementId);
    writeLocalDB(db);
  },

  async seedDemoData() {
    if (mode === "api") {
      await api.post("/workspace/seed-demo");
      return;
    }
    const db = readLocalDB();
    if (db.groups.some((g) => g.isDemo)) return;
    const demo = createDemoRecords(db.primaryUser._id);
    db.participants = [...db.participants, ...demo.participants];
    db.groups = [...demo.groups, ...db.groups];
    db.expenses = [...demo.expenses, ...db.expenses];
    db.settlements = [...demo.settlements, ...db.settlements];
    writeLocalDB(db);
  },

  async clearDemoData() {
    if (mode === "api") {
      await api.delete("/workspace/demo");
      return;
    }
    const db = readLocalDB();
    db.expenses = db.expenses.filter((e) => !e.isDemo);
    db.settlements = db.settlements.filter((s) => !s.isDemo);
    db.groups = db.groups.filter((g) => !g.isDemo);
    db.participants = db.participants.filter((p) => p.isPrimary || !p.isDemo);
    writeLocalDB(db);
  },
};
