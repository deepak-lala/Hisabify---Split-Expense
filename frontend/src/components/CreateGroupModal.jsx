import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useHisabify } from "../context/HisabifyContext";
import { dataService } from "../utils/dataService";
import { GROUP_ICONS, IconPlus, IconX } from "./Icons";
import Avatar from "./Avatar";

export default function CreateGroupModal() {
  const { groupModalOpen, closeCreateGroup, workspace, refresh, notify } = useHisabify();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [icon, setIcon] = useState("users");
  const [selectedIds, setSelectedIds] = useState([]);
  const [newNameInput, setNewNameInput] = useState("");
  const [newMembers, setNewMembers] = useState([]);
  const [saving, setSaving] = useState(false);

  const primaryId = workspace?.primaryUser?._id;
  const existingOthers = (workspace?.participants || []).filter((p) => p._id !== primaryId);

  useEffect(() => {
    if (groupModalOpen) {
      setName("");
      setDescription("");
      setCurrency(workspace?.primaryUser?.defaultCurrency || "INR");
      setIcon("users");
      setSelectedIds([]);
      setNewNameInput("");
      setNewMembers([]);
    }
  }, [groupModalOpen, workspace?.primaryUser?.defaultCurrency]);

  const toggleExisting = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const addNewName = () => {
    const t = newNameInput.trim();
    if (!t) return;
    if (!newMembers.some((m) => m.toLowerCase() === t.toLowerCase())) {
      setNewMembers((prev) => [...prev, t]);
    }
    setNewNameInput("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      notify("Group name required", "Enter a name like 'Manali Trip' or 'Flatmates'.", "error");
      return;
    }
    setSaving(true);
    try {
      await dataService.createGroup({
        name: name.trim(),
        description: description.trim(),
        icon,
        currency,
        memberIds: selectedIds,
        newMembers,
      });
      await refresh();
      notify("Group created", `"${name.trim()}" is ready to split expenses.`);
      closeCreateGroup();
    } catch (err) {
      notify("Could not create group", err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {groupModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeCreateGroup}
          className="fixed inset-0 z-[100] bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-navy-950">Create New Group</h2>
                <p className="text-xs text-slate-500 mt-0.5">Add participants now or anytime later.</p>
              </div>
              <button
                type="button"
                onClick={closeCreateGroup}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                aria-label="Close"
              >
                <IconX size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Group Name *</label>
                <input
                  className="hs-input"
                  placeholder="e.g., Manali Trip, Flat 302, Family Expenses"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Description</label>
                  <input
                    className="hs-input"
                    placeholder="Short note (optional)"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Currency</label>
                  <select className="hs-input" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Group Type</label>
                <div className="flex flex-wrap gap-2">
                  {GROUP_ICONS.map(({ id, label, Icon }) => {
                    const active = icon === id;
                    return (
                      <button
                        type="button"
                        key={id}
                        onClick={() => setIcon(id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                          active
                            ? "bg-violet-600 text-white border-violet-600 shadow-sm"
                            : "bg-white text-slate-600 border-slate-200 hover:border-violet-300"
                        }`}
                      >
                        <Icon size={14} />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 mb-1.5 block">Add New Participants</label>
                <div className="flex gap-2">
                  <input
                    className="hs-input flex-1"
                    placeholder="Type a friend's name & press Add"
                    value={newNameInput}
                    onChange={(e) => setNewNameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addNewName();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={addNewName}
                    className="hs-btn-secondary px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1"
                  >
                    <IconPlus size={15} /> Add
                  </button>
                </div>
                {newMembers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {newMembers.map((m) => (
                      <span
                        key={m}
                        className="inline-flex items-center gap-1.5 bg-violet-50 text-violet-700 text-xs font-medium px-2.5 py-1 rounded-full border border-violet-200"
                      >
                        {m}
                        <button
                          type="button"
                          onClick={() => setNewMembers((prev) => prev.filter((x) => x !== m))}
                          className="hover:text-rose-600"
                        >
                          <IconX size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {existingOthers.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-slate-600 mb-1.5 block">
                    Or Pick Existing People
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {existingOthers.map((p) => {
                      const active = selectedIds.includes(p._id);
                      return (
                        <button
                          type="button"
                          key={p._id}
                          onClick={() => toggleExisting(p._id)}
                          className={`inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full text-xs font-medium border transition ${
                            active
                              ? "bg-violet-50 border-violet-500 text-violet-700"
                              : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          <Avatar name={p.name} color={p.color} size="xs" />
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={closeCreateGroup}
                className="hs-btn-secondary px-4 py-2.5 rounded-xl text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="hs-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-60"
              >
                {saving ? "Creating..." : "Create Group"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
