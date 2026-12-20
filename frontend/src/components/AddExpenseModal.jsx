import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useHisabify } from "../context/HisabifyContext";
import { dataService } from "../utils/dataService";
import {
  computeExpenseShares,
  fromCents,
  getId,
  normalizeCategory,
  toCents,
} from "../utils/calculations";
import { formatMoney, getCurrencySymbol, toInputDate } from "../utils/currency";
import { CATEGORIES, IconX } from "./Icons";
import Avatar from "./Avatar";

const SPLIT_TYPES = [
  { id: "EQUAL", label: "Equal" },
  { id: "EXACT", label: "Custom" },
  { id: "PERCENTAGE", label: "Percent (%)" },
  { id: "SHARES", label: "Shares" },
];

export default function AddExpenseModal() {
  const { expenseModal, closeExpenseModal, workspace, refresh, notify, openCreateGroup } = useHisabify();
  const { open, groupId: presetGroupId, expense: editingExpense } = expenseModal;

  const groups = workspace?.groups || [];
  const primaryId = workspace?.primaryUser?._id;

  const [groupId, setGroupId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [date, setDate] = useState(toInputDate());
  const [paidBy, setPaidBy] = useState("");
  const [notes, setNotes] = useState("");
  const [splitType, setSplitType] = useState("EQUAL");
  const [splitAmong, setSplitAmong] = useState([]);
  const [customValues, setCustomValues] = useState({});
  const [saving, setSaving] = useState(false);

  const selectedGroup = useMemo(() => groups.find((g) => g._id === groupId), [groups, groupId]);
  const members = selectedGroup?.members || [];
  const currency = selectedGroup?.currency || "INR";
  const sym = getCurrencySymbol(currency);

  useEffect(() => {
    if (!open) return;

    if (editingExpense) {
      const gId = getId(editingExpense.group) || presetGroupId || groups[0]?._id || "";
      const grp = groups.find((g) => g._id === gId);
      setGroupId(gId);
      setDescription(editingExpense.description || "");
      setAmount(String(editingExpense.amount || ""));
      setCategory(normalizeCategory(editingExpense.category));
      setDate(toInputDate(editingExpense.date || editingExpense.createdAt));
      setPaidBy(getId(editingExpense.paidBy) || primaryId || "");
      setNotes(editingExpense.notes || "");
      setSplitType(editingExpense.splitType || "EQUAL");

      const mIds = (grp?.members || []).map((m) => m._id);
      const among = (editingExpense.splitAmong || []).map(getId);
      setSplitAmong(among.length ? among : mIds);

      const vals = {};
      (editingExpense.splitDetails || []).forEach((d) => {
        const uid = getId(d.user);
        if (editingExpense.splitType === "EXACT") vals[uid] = String(d.amount ?? "");
        if (editingExpense.splitType === "PERCENTAGE") vals[uid] = String(d.percentage ?? "");
        if (editingExpense.splitType === "SHARES") vals[uid] = String(d.shares ?? "");
      });
      setCustomValues(vals);
    } else {
      const gId = presetGroupId || groups[0]?._id || "";
      const grp = groups.find((g) => g._id === gId);
      setGroupId(gId);
      setDescription("");
      setAmount("");
      setCategory("Food");
      setDate(toInputDate());
      setPaidBy(primaryId || grp?.members?.[0]?._id || "");
      setNotes("");
      setSplitType("EQUAL");
      setSplitAmong((grp?.members || []).map((m) => m._id));
      setCustomValues({});
    }
  }, [open, editingExpense, presetGroupId, groups.length]);

  const handleGroupChange = (newGid) => {
    setGroupId(newGid);
    const grp = groups.find((g) => g._id === newGid);
    const mIds = (grp?.members || []).map((m) => m._id);
    setSplitAmong(mIds);
    setCustomValues({});
    if (grp && !mIds.includes(paidBy)) {
      setPaidBy(mIds.includes(primaryId) ? primaryId : mIds[0] || "");
    }
  };

  const toggleSplitMember = (id) => {
    setSplitAmong((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  const fillEvenCustom = () => {
    const amt = Number(amount) || 0;
    if (!members.length) return;
    if (splitType === "EXACT") {
      const totalCents = toCents(amt);
      const base = Math.floor(totalCents / members.length);
      let rem = totalCents - base * members.length;
      const next = {};
      members.forEach((m) => {
        next[m._id] = fromCents(base + (rem > 0 ? 1 : 0)).toFixed(2);
        if (rem > 0) rem -= 1;
      });
      setCustomValues(next);
    } else if (splitType === "PERCENTAGE") {
      const base = Math.floor((10000 / members.length)) / 100;
      const next = {};
      let sum = 0;
      members.forEach((m, idx) => {
        if (idx === members.length - 1) next[m._id] = (100 - sum).toFixed(2);
        else {
          next[m._id] = base.toFixed(2);
          sum += base;
        }
      });
      setCustomValues(next);
    } else if (splitType === "SHARES") {
      const next = {};
      members.forEach((m) => (next[m._id] = "1"));
      setCustomValues(next);
    }
  };

  // Live split preview & exact validation
  const preview = useMemo(() => {
    const amtNum = Number(amount) || 0;
    const totalCents = toCents(amtNum);
    if (amtNum <= 0 || !members.length) return { shares: {}, error: null, helper: "" };

    if (splitType === "EXACT") {
      const details = members.map((m) => ({
        user: m._id,
        amount: Number(customValues[m._id]) || 0,
      }));
      const sumCents = details.reduce((s, d) => s + toCents(d.amount), 0);
      const diff = fromCents(totalCents - sumCents);
      return {
        shares: computeExpenseShares({ amount: amtNum, splitType: "EXACT", splitDetails: details }, members),
        error: Math.abs(totalCents - sumCents) > 0 ? `Remaining to allocate: ${formatMoney(diff, currency)}` : null,
        helper: `Total entered: ${formatMoney(fromCents(sumCents), currency)} of ${formatMoney(amtNum, currency)}`,
      };
    }

    if (splitType === "PERCENTAGE") {
      const details = members.map((m) => ({
        user: m._id,
        percentage: Number(customValues[m._id]) || 0,
      }));
      const sumPct = details.reduce((s, d) => s + d.percentage, 0);
      const diff = 100 - sumPct;
      return {
        shares:
          Math.abs(diff) <= 0.01
            ? computeExpenseShares({ amount: amtNum, splitType: "PERCENTAGE", splitDetails: details }, members)
            : {},
        error: Math.abs(diff) > 0.01 ? `Remaining percentage: ${diff.toFixed(2)}%` : null,
        helper: `Total entered: ${sumPct.toFixed(2)}% of 100%`,
      };
    }

    if (splitType === "SHARES") {
      const details = members.map((m) => ({
        user: m._id,
        shares: Math.max(0, Number(customValues[m._id]) || 0),
      }));
      const sumShares = details.reduce((s, d) => s + d.shares, 0);
      return {
        shares:
          sumShares > 0
            ? computeExpenseShares({ amount: amtNum, splitType: "SHARES", splitDetails: details }, members)
            : {},
        error: sumShares <= 0 ? "Assign at least 1 share to someone" : null,
        helper: `Total shares: ${sumShares}`,
      };
    }

    const active = splitAmong.length ? splitAmong : members.map((m) => m._id);
    return {
      shares: computeExpenseShares({ amount: amtNum, splitType: "EQUAL", splitAmong: active }, members),
      error: active.length === 0 ? "Select at least one participant" : null,
      helper: `Split equally among ${active.length} participant${active.length !== 1 ? "s" : ""}`,
    };
  }, [amount, members, splitType, splitAmong, customValues, currency]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!groupId) {
      notify("Create a group first", "Every expense belongs to a group.", "error");
      return;
    }
    if (!description.trim()) {
      notify("Description required", "Enter what this expense was for.", "error");
      return;
    }
    if (!(Number(amount) > 0)) {
      notify("Invalid amount", "Please enter an amount greater than 0.", "error");
      return;
    }
    if (preview.error) {
      notify("Check split amounts", preview.error, "error");
      return;
    }

    const splitDetails =
      splitType === "EQUAL"
        ? undefined
        : members.map((m) => ({
            user: m._id,
            amount: splitType === "EXACT" ? Number(customValues[m._id]) || 0 : undefined,
            percentage: splitType === "PERCENTAGE" ? Number(customValues[m._id]) || 0 : undefined,
            shares: splitType === "SHARES" ? Math.max(0, Number(customValues[m._id]) || 0) : undefined,
          }));

    const payload = {
      description: description.trim(),
      amount: Number(amount),
      paidBy: paidBy || members[0]?._id,
      category,
      date,
      notes: notes.trim(),
      splitType,
      splitAmong: splitType === "EQUAL" ? splitAmong : members.map((m) => m._id),
      splitDetails,
    };

    setSaving(true);
    try {
      if (editingExpense) {
        await dataService.updateExpense(groupId, editingExpense._id, payload);
        notify("Expense updated", `"${payload.description}" has been saved.`);
      } else {
        await dataService.addExpense(groupId, payload);
        notify("Expense added", `${formatMoney(payload.amount, currency)} added to ${selectedGroup?.name}.`);
      }
      await refresh();
      closeExpenseModal();
    } catch (err) {
      notify("Could not save expense", err.response?.data?.message || err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeExpenseModal}
          className="fixed inset-0 z-[100] bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-navy-950">
                  {editingExpense ? "Edit Expense" : "Add Expense"}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Split equally, by exact amount, percentage, or shares.
                </p>
              </div>
              <button
                type="button"
                onClick={closeExpenseModal}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                aria-label="Close"
              >
                <IconX size={18} />
              </button>
            </div>

            {groups.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-sm text-slate-600">You don't have any groups yet. Create one to start adding expenses.</p>
                <button
                  type="button"
                  onClick={() => {
                    closeExpenseModal();
                    openCreateGroup();
                  }}
                  className="hs-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold"
                >
                  Create Your First Group
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Group *</label>
                    <select
                      className="hs-input"
                      value={groupId}
                      disabled={Boolean(editingExpense)}
                      onChange={(e) => handleGroupChange(e.target.value)}
                    >
                      {groups.map((g) => (
                        <option key={g._id} value={g._id}>
                          {g.name} ({g.currency})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Date *</label>
                    <input
                      type="date"
                      className="hs-input"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Description *</label>
                  <input
                    className="hs-input"
                    placeholder="e.g., Dinner at Toit, Cab to Airport, Monthly Rent"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Amount ({sym}) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="0.00"
                      className="hs-input font-mono font-semibold tabular-nums"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Paid By *</label>
                    <select className="hs-input" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
                      {members.map((m) => (
                        <option key={m._id} value={m._id}>
                          {m._id === primaryId ? `${m.name} (You)` : m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Category</label>
                    <select className="hs-input" value={category} onChange={(e) => setCategory(e.target.value)}>
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Split Type Selector */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-600">Split Method</label>
                    {splitType !== "EQUAL" && (
                      <button
                        type="button"
                        onClick={fillEvenCustom}
                        className="text-[11px] font-semibold text-violet-600 hover:underline"
                      >
                        Distribute evenly
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 bg-slate-100 p-1 rounded-xl">
                    {SPLIT_TYPES.map((st) => (
                      <button
                        type="button"
                        key={st.id}
                        onClick={() => {
                          setSplitType(st.id);
                          setCustomValues({});
                        }}
                        className={`py-2 rounded-lg text-xs font-semibold transition ${
                          splitType === st.id
                            ? "bg-white text-violet-700 shadow-sm"
                            : "text-slate-600 hover:text-navy-950"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Participant Splits Panel */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2.5">
                  {members.map((m) => {
                    const isIncluded = splitAmong.includes(m._id);
                    const calculatedShare = preview.shares[m._id] || 0;
                    return (
                      <div key={m._id} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {splitType === "EQUAL" && (
                            <input
                              type="checkbox"
                              checked={isIncluded}
                              onChange={() => toggleSplitMember(m._id)}
                              className="w-4 h-4 accent-violet-600 rounded cursor-pointer"
                            />
                          )}
                          <Avatar name={m.name} color={m.color} size="xs" />
                          <span className="text-sm font-medium text-navy-950 truncate">
                            {m._id === primaryId ? `${m.name} (You)` : m.name}
                          </span>
                        </div>

                        {splitType === "EQUAL" ? (
                          <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                            {isIncluded ? formatMoney(calculatedShare, currency) : "—"}
                          </span>
                        ) : (
                          <div className="flex items-center gap-2 shrink-0">
                            {splitType !== "EXACT" && (
                              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                                {formatMoney(calculatedShare, currency)}
                              </span>
                            )}
                            <div className="relative w-24">
                              <input
                                type="number"
                                step={splitType === "SHARES" ? "1" : "0.01"}
                                min="0"
                                placeholder={splitType === "EXACT" ? "0.00" : splitType === "PERCENTAGE" ? "0" : "1"}
                                value={customValues[m._id] ?? ""}
                                onChange={(e) =>
                                  setCustomValues((prev) => ({ ...prev, [m._id]: e.target.value }))
                                }
                                className="w-full px-2.5 py-1.5 pr-6 text-right text-xs font-mono font-semibold rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-violet-600 tabular-nums"
                              />
                              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400">
                                {splitType === "EXACT" ? sym : splitType === "PERCENTAGE" ? "%" : "x"}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 font-medium">{preview.helper}</span>
                    {preview.error ? (
                      <span className="text-rose-600 font-semibold">{preview.error}</span>
                    ) : (
                      Number(amount) > 0 && (
                        <span className="text-emerald-600 font-semibold">Balanced ✓</span>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Notes (optional)</label>
                  <input
                    className="hs-input"
                    placeholder="Add a note, bill number, or receipt memo"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={closeExpenseModal}
                    className="hs-btn-secondary px-4 py-2.5 rounded-xl text-sm font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || Boolean(preview.error)}
                    className="hs-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? "Saving..." : editingExpense ? "Save Changes" : "Add Expense"}
                  </button>
                </div>
              </>
            )}
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
