import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useHisabify } from "../context/HisabifyContext";
import { dataService } from "../utils/dataService";
import { formatMoney } from "../utils/currency";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import {
  GroupIcon,
  IconArrowRight,
  IconPlus,
  IconSearch,
  IconSparkles,
  IconTrash,
  IconUsers,
} from "../components/Icons";

export default function Groups() {
  const { workspace, loading, refresh, notify, openCreateGroup, openAddExpense } = useHisabify();
  const [search, setSearch] = useState("");

  const groups = workspace?.groups || [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        (g.description || "").toLowerCase().includes(q) ||
        g.members.some((m) => m.name.toLowerCase().includes(q))
    );
  }, [groups, search]);

  const handleDeleteGroup = async (e, group) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm(`Delete "${group.name}" and all its expenses and settlements?`)) return;
    try {
      await dataService.deleteGroup(group._id);
      await refresh();
      notify("Group deleted", `"${group.name}" has been removed.`, "info");
    } catch (err) {
      notify("Could not delete group", err.message, "error");
    }
  };

  const handleLoadDemo = async () => {
    await dataService.seedDemoData();
    await refresh();
    notify("Sample data loaded", "Demo groups are ready to explore.", "info");
  };

  if (loading) {
    return <div className="h-64 rounded-2xl bg-slate-200/70 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy-950">My Groups</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Organize expenses for trips, roommates, families, and clubs.
          </p>
        </div>
        <button
          onClick={openCreateGroup}
          className="hs-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
        >
          <IconPlus size={16} /> Create New Group
        </button>
      </div>

      {groups.length > 0 && (
        <div className="relative max-w-md">
          <IconSearch size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="hs-input pl-10"
            placeholder="Search groups or members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {groups.length === 0 ? (
        <EmptyState
          icon={<IconUsers size={26} />}
          title="No groups yet"
          description="Create a group for your next trip, flatmates, or family dinners to start splitting expenses cleanly."
          primaryAction={
            <button onClick={openCreateGroup} className="hs-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2">
              <IconPlus size={16} /> Create New Group
            </button>
          }
          secondaryAction={
            <button onClick={handleLoadDemo} className="hs-btn-secondary px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2">
              <IconSparkles size={15} className="text-violet-600" /> Load Demo Groups
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<IconSearch size={24} />}
          title="No matching groups"
          description={`No groups matched "${search}". Try another keyword.`}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((g, idx) => (
            <motion.div
              key={g._id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="hs-card hs-card-hover p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-navy-900 to-violet-700 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <GroupIcon name={g.icon} size={20} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-display text-base font-bold text-navy-950 truncate">{g.name}</h3>
                        {g.isDemo && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                            Demo
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {g.description || `${g.members.length} participants`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={(e) => handleDeleteGroup(e, g)}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="Delete group"
                  >
                    <IconTrash size={15} />
                  </button>
                </div>

                <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100">
                  <div>
                    <p className="text-[11px] font-medium text-slate-400">Total Group Spend</p>
                    <p className="font-mono text-lg font-bold text-navy-950 tabular-nums">
                      {formatMoney(g.totalSpent, g.currency)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-slate-400">Your Balance</p>
                    <p
                      className={`font-mono text-sm font-bold tabular-nums ${
                        g.userBalance > 0.01
                          ? "text-emerald-600"
                          : g.userBalance < -0.01
                            ? "text-rose-600"
                            : "text-slate-500"
                      }`}
                    >
                      {Math.abs(g.userBalance) <= 0.01
                        ? "Settled"
                        : formatMoney(g.userBalance, g.currency, { showSign: true })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex -space-x-2">
                    {g.members.slice(0, 5).map((m) => (
                      <Avatar key={m._id} name={m.name} color={m.color} size="xs" ring />
                    ))}
                    {g.members.length > 5 && (
                      <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 text-[10px] font-semibold flex items-center justify-center ring-2 ring-white">
                        +{g.members.length - 5}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    {g.expenseCount} expense{g.expenseCount !== 1 ? "s" : ""} · {g.currency}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/groups/${g._id}`}
                    className="flex-1 hs-btn-primary py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    View Group <IconArrowRight size={13} />
                  </Link>
                  <button
                    onClick={() => openAddExpense(g._id)}
                    className="hs-btn-secondary px-3 py-2 rounded-xl text-xs font-semibold"
                    title="Add expense to this group"
                  >
                    + Expense
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
