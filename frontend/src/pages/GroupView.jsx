import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useHisabify } from "../context/HisabifyContext";
import { dataService } from "../utils/dataService";
import { exportExpensesToCSV, getId } from "../utils/calculations";
import { formatMoney, formatShortDate } from "../utils/currency";
import { CategoryDonutChart, SettlementRing } from "../components/Charts";
import Avatar from "../components/Avatar";
import {
  CATEGORIES,
  getCategoryMeta,
  GroupIcon,
  IconArrowLeft,
  IconArrowRight,
  IconCheckCircle,
  IconDownload,
  IconEdit,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUserPlus,
  IconX,
} from "../components/Icons";

export default function GroupView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { workspace, refresh, notify, openAddExpense, openSettleModal } = useHisabify();

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("ALL");
  const [showAddMember, setShowAddMember] = useState(false);
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await dataService.getGroupSummary(id);
      setSummary(data);
    } catch {
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setSearch("");
    setCatFilter("ALL");
    setLoading(true);
    load();
  }, [id, load]);

  useEffect(() => {
    if (workspace) load();
  }, [workspace, load]);

  if (loading) {
    return <div className="h-96 rounded-2xl bg-slate-200/70 animate-pulse" />;
  }

  if (!summary) {
    return (
      <div className="hs-card p-10 text-center space-y-3">
        <p className="font-display text-lg font-bold text-navy-950">Group not found</p>
        <Link to="/groups" className="hs-btn-primary inline-flex px-5 py-2.5 rounded-xl text-sm font-semibold">
          Back to Groups
        </Link>
      </div>
    );
  }

  const { group, expenses, settlements, balances, transactions, categories, stats } = summary;
  const currency = group.currency || "INR";
  const primaryId = workspace?.primaryUser?._id;
  const pMap = {};
  (group.members || []).forEach((m) => (pMap[m._id] = m));

  const filteredExpenses = expenses.filter((e) => {
    const matchesCat = catFilter === "ALL" || e.category === catFilter;
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      e.description.toLowerCase().includes(q) ||
      (e.notes || "").toLowerCase().includes(q) ||
      (e.paidBy?.name || "").toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  const handleCurrencyChange = async (newCurr) => {
    await dataService.updateGroup(group._id, { currency: newCurr });
    await refresh();
    notify("Currency updated", `Group currency changed to ${newCurr}.`);
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!memberName.trim()) return;
    try {
      await dataService.addMember(group._id, { name: memberName.trim(), email: memberEmail.trim() });
      setMemberName("");
      setMemberEmail("");
      setShowAddMember(false);
      await refresh();
      notify("Participant added", `${memberName.trim()} joined ${group.name}.`);
    } catch (err) {
      notify("Could not add participant", err.response?.data?.message || err.message, "error");
    }
  };

  const handleRemoveMember = async (member) => {
    if (!window.confirm(`Remove ${member.name} from ${group.name}?`)) return;
    try {
      await dataService.removeMember(group._id, member._id);
      await refresh();
      notify("Participant removed", `${member.name} was removed from this group.`, "info");
    } catch (err) {
      notify("Cannot remove participant", err.response?.data?.message || err.message, "error");
    }
  };

  const handleDeleteExpense = async (exp) => {
    if (!window.confirm(`Delete "${exp.description}"?`)) return;
    await dataService.deleteExpense(group._id, exp._id);
    await refresh();
    notify("Expense deleted", `"${exp.description}" was removed.`, "info");
  };

  const handleUndoSettlement = async (s) => {
    if (!window.confirm("Undo this settlement payment?")) return;
    await dataService.deleteSettlement(group._id, s._id);
    await refresh();
    notify("Settlement undone", "Balances have been recalculated.", "info");
  };

  const handleDeleteGroup = async () => {
    if (!window.confirm(`Delete "${group.name}" and all its expenses?`)) return;
    await dataService.deleteGroup(group._id);
    await refresh();
    navigate("/groups");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/groups"
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
          >
            <IconArrowLeft size={18} />
          </Link>
          <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-navy-900 to-violet-700 text-white flex items-center justify-center shrink-0">
            <GroupIcon name={group.icon} size={20} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-navy-950 truncate">
                {group.name}
              </h1>
              {group.isDemo && (
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                  Demo
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate">
              {group.description || `${group.members.length} participants`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={currency}
            onChange={(e) => handleCurrencyChange(e.target.value)}
            className="hs-input !w-auto !py-2 !text-xs font-semibold"
            aria-label="Group currency"
          >
            <option value="INR">INR (₹)</option>
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
          </select>
          <button
            onClick={() => exportExpensesToCSV(expenses, pMap, { [group._id]: group })}
            className="hs-btn-secondary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
            title="Export CSV report"
          >
            <IconDownload size={14} /> CSV
          </button>
          <button
            onClick={() => setShowAddMember(true)}
            className="hs-btn-secondary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <IconUserPlus size={14} /> Participant
          </button>
          <button
            onClick={() => openAddExpense(group._id)}
            className="hs-btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <IconPlus size={14} /> Add Expense
          </button>
        </div>
      </div>

      {/* Group Progress Summary */}
      <div className="hs-card p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-6">
        <SettlementRing percent={stats.percentSettled} fullySettled={stats.fullySettled} />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 flex-1 w-full">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Total Spent</p>
            <p className="font-mono text-xl font-bold text-navy-950 tabular-nums mt-0.5">
              {formatMoney(stats.totalSpent, currency)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Settled</p>
            <p className="font-mono text-xl font-bold text-emerald-600 tabular-nums mt-0.5">
              {formatMoney(stats.totalSettled, currency)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Pending</p>
            <p className="font-mono text-xl font-bold text-rose-600 tabular-nums mt-0.5">
              {formatMoney(stats.amountRemaining, currency)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Activity</p>
            <p className="text-xl font-bold text-navy-950 mt-0.5">
              {stats.expenseCount}{" "}
              <span className="text-xs font-medium text-slate-400">expenses</span>
            </p>
          </div>
        </div>
      </div>

      {/* Balances & Smart Settlements + Category Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Individual Member Balances */}
          <div className="hs-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-navy-950">Participant Balances</h2>
              <button
                onClick={() => setShowAddMember(true)}
                className="text-xs font-semibold text-violet-600 hover:underline"
              >
                + Add participant
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {group.members.map((m) => {
                const bal = balances[m._id] || 0;
                const isYou = m._id === primaryId;
                return (
                  <div
                    key={m._id}
                    className="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={m.name} color={m.color} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy-950 truncate">
                          {isYou ? `${m.name} (You)` : m.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {bal > 0.01 ? "gets back" : bal < -0.01 ? "owes" : "settled up"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          bal > 0.01 ? "text-emerald-600" : bal < -0.01 ? "text-rose-600" : "text-slate-500"
                        }`}
                      >
                        {formatMoney(bal, currency, { showSign: true })}
                      </span>
                      {!isYou && Math.abs(bal) <= 0.01 && (
                        <button
                          onClick={() => handleRemoveMember(m)}
                          className="text-slate-300 hover:text-rose-500 p-1"
                          title="Remove participant"
                        >
                          <IconX size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Smart Settlement Plan */}
          <div className="hs-card p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-navy-950 mb-1">Suggested Settlements</h2>
            <p className="text-xs text-slate-500 mb-4">
              Smart algorithm minimizes payments needed to clear this group.
            </p>
            {transactions.length === 0 ? (
              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex items-center gap-3 text-emerald-800 text-sm font-medium">
                <IconCheckCircle size={20} className="text-emerald-600 shrink-0" />
                Everyone in {group.name} is completely settled up!
              </div>
            ) : (
              <div className="space-y-2.5">
                {transactions.map((t, i) => (
                  <div
                    key={`${t.from}-${t.to}-${i}`}
                    className="p-3.5 rounded-xl bg-violet-50/70 border border-violet-100 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2 text-sm text-navy-950">
                      <Avatar name={pMap[t.from]?.name} color={pMap[t.from]?.color} size="xs" />
                      <strong>{pMap[t.from]?.name || "Member"}</strong>
                      <IconArrowRight size={14} className="text-violet-500" />
                      <Avatar name={pMap[t.to]?.name} color={pMap[t.to]?.color} size="xs" />
                      <strong>{pMap[t.to]?.name || "Member"}</strong>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-navy-950 tabular-nums">
                        {formatMoney(t.amount, currency)}
                      </span>
                      <button
                        onClick={() => openSettleModal({ ...t, groupId: group._id })}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                      >
                        Mark Paid
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Category Breakdown Report */}
        <div className="hs-card p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-navy-950 mb-1">Group Expense Report</h2>
          <p className="text-xs text-slate-500 mb-4">Breakdown by category</p>
          <CategoryDonutChart categories={categories} currency={currency} />
        </div>
      </div>

      {/* Group Expenses Ledger */}
      <div className="hs-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-navy-950">Group Expenses</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <IconSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="hs-input !py-2 !pl-8 !text-xs w-48"
                placeholder="Search expenses..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="hs-input !py-2 !text-xs !w-auto"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
            >
              <option value="ALL">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">No expenses match your filter.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredExpenses.map((exp) => {
              const meta = getCategoryMeta(exp.category);
              const shareEntries = Object.entries(exp.shares || {});
              return (
                <div
                  key={exp._id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: meta.bg, color: meta.color }}
                    >
                      <meta.Icon size={17} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-navy-950">{exp.description}</p>
                        {exp.isDemo && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            Demo
                          </span>
                        )}
                        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {exp.splitType}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Paid by <strong>{exp.paidBy?.name || "Member"}</strong> · {meta.label} ·{" "}
                        {formatShortDate(exp.date || exp.createdAt)}
                      </p>
                      {shareEntries.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {shareEntries.map(([uid, shareAmt]) => (
                            <span
                              key={uid}
                              className="text-[10px] bg-slate-50 border border-slate-200/80 text-slate-600 px-2 py-0.5 rounded-md font-mono tabular-nums"
                            >
                              {pMap[uid]?.name?.split(" ")[0] || "Member"}: {formatMoney(shareAmt, currency)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="font-mono text-base font-bold text-navy-950 tabular-nums">
                      {formatMoney(exp.amount, currency)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openAddExpense(group._id, exp)}
                        className="p-2 rounded-lg text-slate-400 hover:text-violet-700 hover:bg-violet-50 transition"
                        title="Edit expense"
                      >
                        <IconEdit size={15} />
                      </button>
                      <button
                        onClick={() => handleDeleteExpense(exp)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Delete expense"
                      >
                        <IconTrash size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Settlement History */}
      {settlements.length > 0 && (
        <div className="hs-card p-5 sm:p-6">
          <h2 className="font-display text-lg font-bold text-navy-950 mb-4">Recorded Settlements</h2>
          <div className="divide-y divide-slate-100">
            {settlements.map((s) => (
              <div key={s._id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-navy-950">
                    <strong>{s.from?.name || "Member"}</strong> paid{" "}
                    <strong>{s.to?.name || "Member"}</strong>
                  </p>
                  <p className="text-xs text-slate-500">
                    {s.method || "UPI"} · {formatShortDate(s.date || s.createdAt)}
                    {s.note ? ` · ${s.note}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-sm font-bold text-emerald-600 tabular-nums">
                    {formatMoney(s.amount, currency)}
                  </span>
                  <button
                    onClick={() => handleUndoSettlement(s)}
                    className="text-xs text-slate-400 hover:text-rose-600 font-medium"
                  >
                    Undo
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Danger zone */}
      <div className="flex justify-end">
        <button
          onClick={handleDeleteGroup}
          className="text-xs font-semibold text-rose-500 hover:text-rose-700 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-rose-50 transition"
        >
          <IconTrash size={14} /> Delete this group
        </button>
      </div>

      {/* Add Participant Modal */}
      <AnimatePresence>
        {showAddMember && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowAddMember(false)}
            className="fixed inset-0 z-[100] bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.form
              onSubmit={handleAddMember}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-navy-950">Add Participant</h3>
                <button type="button" onClick={() => setShowAddMember(false)} className="text-slate-400 hover:text-slate-700">
                  <IconX size={18} />
                </button>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Name *</label>
                <input
                  className="hs-input"
                  placeholder="e.g., Kabir Singh"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Email (optional)</label>
                <input
                  type="email"
                  className="hs-input"
                  placeholder="For optional email alerts"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                />
              </div>
              <button type="submit" className="w-full hs-btn-primary py-2.5 rounded-xl text-sm font-semibold">
                Add to {group.name}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
