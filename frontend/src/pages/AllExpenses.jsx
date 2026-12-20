import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useHisabify } from "../context/HisabifyContext";
import { dataService } from "../utils/dataService";
import { exportExpensesToCSV, fromCents, getId, normalizeCategory, toCents } from "../utils/calculations";
import { formatMoney, formatShortDate } from "../utils/currency";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import {
  CATEGORIES,
  getCategoryMeta,
  IconDownload,
  IconEdit,
  IconPlus,
  IconReceipt,
  IconSearch,
  IconTrash,
} from "../components/Icons";

export default function AllExpenses() {
  const { workspace, loading, refresh, notify, openAddExpense } = useHisabify();
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [catFilter, setCatFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  const groups = workspace?.groups || [];
  const expenses = workspace?.expenses || [];
  const primaryId = workspace?.primaryUser?._id;
  const currency = workspace?.primaryUser?.defaultCurrency || "INR";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (groupFilter !== "ALL" && getId(e.group) !== groupFilter) return false;
        if (catFilter !== "ALL" && normalizeCategory(e.category) !== catFilter) return false;
        const expDate = new Date(e.date || e.createdAt);
        if (fromDate && expDate < new Date(`${fromDate}T00:00:00`)) return false;
        if (toDate && expDate > new Date(`${toDate}T23:59:59`)) return false;
        if (q) {
          const hay = `${e.description} ${e.notes || ""} ${e.paidBy?.name || ""} ${e.group?.name || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "oldest") return new Date(a.date || a.createdAt) - new Date(b.date || b.createdAt);
        if (sortBy === "highest") return b.amount - a.amount;
        if (sortBy === "lowest") return a.amount - b.amount;
        return new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt);
      });
  }, [expenses, search, groupFilter, catFilter, fromDate, toDate, sortBy]);

  const filteredTotal = useMemo(
    () => fromCents(filtered.reduce((s, e) => s + toCents(e.amount), 0)),
    [filtered]
  );

  const handleDelete = async (exp) => {
    if (!window.confirm(`Delete "${exp.description}"?`)) return;
    await dataService.deleteExpense(getId(exp.group), exp._id);
    await refresh();
    notify("Expense deleted", `"${exp.description}" removed.`, "info");
  };

  const resetFilters = () => {
    setSearch("");
    setGroupFilter("ALL");
    setCatFilter("ALL");
    setFromDate("");
    setToDate("");
    setSortBy("newest");
  };

  if (loading) {
    return <div className="h-72 rounded-2xl bg-slate-200/70 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy-950">All Expenses</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Search, filter, edit, or export every shared transaction.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {filtered.length > 0 && (
            <button
              onClick={() => exportExpensesToCSV(filtered)}
              className="hs-btn-secondary px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <IconDownload size={15} /> Export CSV
            </button>
          )}
          <button
            onClick={() => openAddExpense()}
            className="hs-btn-primary px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <IconPlus size={15} /> Add Expense
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="hs-card p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <IconSearch size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="hs-input pl-9 !py-2 !text-xs"
              placeholder="Search description, payer, group, or note..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="hs-input !py-2 !text-xs"
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
          >
            <option value="ALL">All Groups</option>
            {groups.map((g) => (
              <option key={g._id} value={g._id}>
                {g.name}
              </option>
            ))}
          </select>
          <select
            className="hs-input !py-2 !text-xs"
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
          <select
            className="hs-input !py-2 !text-xs"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="highest">Highest Amount</option>
            <option value="lowest">Lowest Amount</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Date Range:</span>
            <input
              type="date"
              className="hs-input !w-auto !py-1.5 !text-xs"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
            <span>to</span>
            <input
              type="date"
              className="hs-input !w-auto !py-1.5 !text-xs"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
            {(search || groupFilter !== "ALL" || catFilter !== "ALL" || fromDate || toDate) && (
              <button onClick={resetFilters} className="text-violet-600 font-semibold hover:underline ml-1">
                Clear filters
              </button>
            )}
          </div>
          <div className="text-xs font-medium text-slate-500">
            Showing <strong className="text-navy-950">{filtered.length}</strong> expenses · Total{" "}
            <strong className="font-mono text-navy-950 tabular-nums">{formatMoney(filteredTotal, currency)}</strong>
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<IconReceipt size={24} />}
          title="No expenses found"
          description={
            expenses.length === 0
              ? "Add your first shared expense to start tracking balances."
              : "Try clearing or adjusting your search and date filters."
          }
          primaryAction={
            <button onClick={() => openAddExpense()} className="hs-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold">
              Add Expense
            </button>
          }
        />
      ) : (
        <div className="hs-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Expense</th>
                  <th className="py-3 px-4">Group</th>
                  <th className="py-3 px-4">Paid By</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Split</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((exp) => {
                  const meta = getCategoryMeta(exp.category);
                  const gCurr = exp.group?.currency || currency;
                  return (
                    <tr key={exp._id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <span
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: meta.bg, color: meta.color }}
                          >
                            <meta.Icon size={16} />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-semibold text-navy-950 truncate max-w-[220px]">
                                {exp.description}
                              </span>
                              {exp.isDemo && (
                                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                  Demo
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {meta.label}
                              {exp.notes ? ` · ${exp.notes}` : ""}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <Link
                          to={`/groups/${getId(exp.group)}`}
                          className="text-xs font-medium text-violet-700 hover:underline"
                        >
                          {exp.group?.name || "Group"}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <Avatar name={exp.paidBy?.name} color={exp.paidBy?.color} size="xs" />
                          <span className="text-xs font-medium text-slate-700">
                            {getId(exp.paidBy) === primaryId ? "You" : exp.paidBy?.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500">
                        {formatShortDate(exp.date || exp.createdAt)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {exp.splitType}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-sm font-bold text-navy-950 tabular-nums">
                        {formatMoney(exp.amount, gCurr)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openAddExpense(getId(exp.group), exp)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-violet-700 hover:bg-violet-50 transition"
                            title="Edit"
                          >
                            <IconEdit size={15} />
                          </button>
                          <button
                            onClick={() => handleDelete(exp)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Delete"
                          >
                            <IconTrash size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
