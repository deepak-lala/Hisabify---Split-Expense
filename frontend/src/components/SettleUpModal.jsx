import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useHisabify } from "../context/HisabifyContext";
import { dataService } from "../utils/dataService";
import { getCurrencySymbol, toInputDate } from "../utils/currency";
import { IconArrowRight, IconCheckCircle, IconX } from "./Icons";
import Avatar from "./Avatar";

export default function SettleUpModal() {
  const { settleModal, closeSettleModal, workspace, refresh, notify } = useHisabify();
  const { open, preset } = settleModal;

  const groups = workspace?.groups || [];
  const [groupId, setGroupId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("UPI");
  const [date, setDate] = useState(toInputDate());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const selectedGroup = groups.find((g) => g._id === groupId);
  const members = selectedGroup?.members || workspace?.participants || [];
  const sym = getCurrencySymbol(selectedGroup?.currency || "INR");

  useEffect(() => {
    if (!open) return;
    const gId = preset?.groupId || groups[0]?._id || "";
    const grp = groups.find((g) => g._id === gId);
    setGroupId(gId);
    setFrom(preset?.from || grp?.members?.[0]?._id || "");
    setTo(preset?.to || grp?.members?.[1]?._id || "");
    setAmount(preset?.amount ? Number(preset.amount).toFixed(2) : "");
    setMethod("UPI");
    setDate(toInputDate());
    setNote("");
  }, [open, preset, groups.length]);

  const fromUser = members.find((m) => m._id === from);
  const toUser = members.find((m) => m._id === to);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!groupId || !from || !to) {
      notify("Missing details", "Please select group, payer, and recipient.", "error");
      return;
    }
    if (from === to) {
      notify("Invalid transfer", "Payer and recipient must be different.", "error");
      return;
    }
    if (!(Number(amount) > 0)) {
      notify("Invalid amount", "Enter a settlement amount greater than 0.", "error");
      return;
    }

    setSaving(true);
    try {
      await dataService.settleUp(groupId, {
        from,
        to,
        amount: Number(amount),
        method,
        date,
        note: note.trim(),
      });
      await refresh();
      notify(
        "Settlement recorded",
        `${fromUser?.name || "Member"} paid ${sym}${Number(amount).toFixed(2)} to ${toUser?.name || "Member"}.`
      );
      closeSettleModal();
    } catch (err) {
      notify("Could not record payment", err.response?.data?.message || err.message, "error");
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
          onClick={closeSettleModal}
          className="fixed inset-0 z-[100] bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <IconCheckCircle size={18} />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-navy-950">Record Settlement</h2>
                  <p className="text-xs text-slate-500">Mark a balance payment as paid.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSettleModal}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <IconX size={18} />
              </button>
            </div>

            {fromUser && toUser && (
              <div className="flex items-center justify-between bg-violet-50 border border-violet-100 rounded-xl px-4 py-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar name={fromUser.name} color={fromUser.color} size="sm" />
                  <span className="text-sm font-semibold text-navy-950 truncate">{fromUser.name}</span>
                </div>
                <IconArrowRight size={16} className="text-violet-600 shrink-0 mx-2" />
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold text-navy-950 truncate">{toUser.name}</span>
                  <Avatar name={toUser.name} color={toUser.color} size="sm" />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Group</label>
              <select
                className="hs-input"
                value={groupId}
                onChange={(e) => {
                  const newGid = e.target.value;
                  const grp = groups.find((g) => g._id === newGid);
                  setGroupId(newGid);
                  setFrom(grp?.members?.[0]?._id || "");
                  setTo(grp?.members?.[1]?._id || grp?.members?.[0]?._id || "");
                }}
              >
                {groups.map((g) => (
                  <option key={g._id} value={g._id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Who Paid</label>
                <select className="hs-input" value={from} onChange={(e) => setFrom(e.target.value)}>
                  {members.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Paid To</label>
                <select className="hs-input" value={to} onChange={(e) => setTo(e.target.value)}>
                  {members.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Amount ({sym})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="hs-input font-mono font-semibold tabular-nums"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Method</label>
                <select className="hs-input" value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="UPI">UPI (GPay / PhonePe)</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Card">Card</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Date</label>
                <input type="date" className="hs-input" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Note (optional)</label>
                <input
                  className="hs-input"
                  placeholder="UPI ref or memo"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={closeSettleModal}
                className="hs-btn-secondary px-4 py-2.5 rounded-xl text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition shadow-sm disabled:opacity-60"
              >
                {saving ? "Recording..." : "Mark as Paid"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
