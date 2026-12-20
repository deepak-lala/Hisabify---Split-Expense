import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useHisabify } from "../context/HisabifyContext";
import { dataService } from "../utils/dataService";
import { getId } from "../utils/calculations";
import { formatMoney, formatShortDate } from "../utils/currency";
import EmptyState from "../components/EmptyState";
import {
  getCategoryMeta,
  IconActivity,
  IconCheckCircle,
  IconUsers,
} from "../components/Icons";

export default function Activity() {
  const { workspace, loading, refresh, notify } = useHisabify();
  const [typeFilter, setTypeFilter] = useState("ALL");

  const items = useMemo(() => {
    if (!workspace) return [];
    const expItems = (workspace.expenses || []).map((e) => ({
      id: `exp-${e._id}`,
      rawId: e._id,
      type: "expense",
      title: `${e.paidBy?.name || "Member"} added "${e.description}"`,
      subtitle: `${e.group?.name || "Group"} · ${e.category} · ${e.splitType}`,
      amount: e.amount,
      currency: e.group?.currency || "INR",
      groupId: getId(e.group),
      date: e.date || e.createdAt,
      category: e.category,
      isDemo: e.isDemo,
    }));

    const setItems = (workspace.settlements || []).map((s) => ({
      id: `set-${s._id}`,
      rawId: s._id,
      type: "settlement",
      title: `${s.from?.name || "Member"} paid ${s.to?.name || "Member"}`,
      subtitle: `${s.group?.name || "Group"} · ${s.method || "UPI"}${s.note ? ` · ${s.note}` : ""}`,
      amount: s.amount,
      currency: s.group?.currency || "INR",
      groupId: getId(s.group),
      date: s.date || s.createdAt,
      isDemo: s.isDemo,
    }));

    const grpItems = (workspace.groups || []).map((g) => ({
      id: `grp-${g._id}`,
      rawId: g._id,
      type: "group",
      title: `Created group "${g.name}"`,
      subtitle: `${g.members.length} participants · ${g.currency}`,
      groupId: g._id,
      date: g.createdAt,
      isDemo: g.isDemo,
    }));

    return [...expItems, ...setItems, ...grpItems]
      .filter((x) => typeFilter === "ALL" || x.type === typeFilter)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [workspace, typeFilter]);

  const handleUndoSettlement = async (item) => {
    if (!window.confirm("Undo this settlement record?")) return;
    await dataService.deleteSettlement(item.groupId, item.rawId);
    await refresh();
    notify("Settlement undone", "Balances have been updated.", "info");
  };

  if (loading) {
    return <div className="h-72 rounded-2xl bg-slate-200/70 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy-950">Activity History</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Chronological log of all expenses, settlements, and groups.
          </p>
        </div>

        <div className="inline-flex bg-white border border-slate-200 p-1 rounded-xl self-start">
          {[
            { id: "ALL", label: "All" },
            { id: "expense", label: "Expenses" },
            { id: "settlement", label: "Settlements" },
            { id: "group", label: "Groups" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                typeFilter === tab.id
                  ? "bg-violet-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-navy-950"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<IconActivity size={24} />}
          title="No activity recorded yet"
          description="As you create groups, add expenses, and settle payments, your complete timeline will appear here."
        />
      ) : (
        <div className="hs-card divide-y divide-slate-100">
          {items.map((item) => {
            const catMeta = item.type === "expense" ? getCategoryMeta(item.category) : null;
            return (
              <div
                key={item.id}
                className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  {item.type === "expense" && catMeta && (
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: catMeta.bg, color: catMeta.color }}
                    >
                      <catMeta.Icon size={17} />
                    </span>
                  )}
                  {item.type === "settlement" && (
                    <span className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <IconCheckCircle size={18} />
                    </span>
                  )}
                  {item.type === "group" && (
                    <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <IconUsers size={18} />
                    </span>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        to={`/groups/${item.groupId}`}
                        className="text-sm font-semibold text-navy-950 hover:text-violet-700 transition"
                      >
                        {item.title}
                      </Link>
                      {item.isDemo && (
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                          Demo
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{item.subtitle}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{formatShortDate(item.date)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:shrink-0 pl-13 sm:pl-0">
                  {typeof item.amount === "number" && (
                    <span
                      className={`font-mono text-sm font-bold tabular-nums ${
                        item.type === "settlement" ? "text-emerald-600" : "text-navy-950"
                      }`}
                    >
                      {item.type === "settlement" ? "+" : ""}
                      {formatMoney(item.amount, item.currency)}
                    </span>
                  )}
                  {item.type === "settlement" && (
                    <button
                      onClick={() => handleUndoSettlement(item)}
                      className="text-xs text-slate-400 hover:text-rose-600 font-medium"
                    >
                      Undo
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
