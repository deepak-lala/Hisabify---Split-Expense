import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useHisabify } from "../context/HisabifyContext";
import { dataService } from "../utils/dataService";
import { formatMoney, formatShortDate } from "../utils/currency";
import { getId } from "../utils/calculations";
import { MonthlySpendingChart, CategoryDonutChart } from "../components/Charts";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import {
  getCategoryMeta,
  GroupIcon,
  IconArrowDownLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconCheckCircle,
  IconPlus,
  IconReceipt,
  IconScale,
  IconSparkles,
  IconTrendingUp,
  IconUsers,
  IconWallet,
} from "../components/Icons";

export default function Dashboard() {
  const { workspace, loading, error, refresh, notify, openAddExpense, openCreateGroup, openSettleModal } =
    useHisabify();

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-40 rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 rounded-2xl bg-slate-200/70" />
          <div className="h-72 rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  if (error || !workspace) {
    return (
      <EmptyState
        icon={<IconWallet size={26} />}
        title="Could not load workspace"
        description={error || "Something went wrong while loading your Hisabify workspace. Please try again."}
        primaryAction={
          <button
            onClick={refresh}
            className="hs-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold"
          >
            Retry Loading
          </button>
        }
      />
    );
  }

  const { primaryUser, participants, groups, expenses, categories, monthly, stats } = workspace;
  const currency = primaryUser?.defaultCurrency || "INR";

  const pMap = {};
  participants.forEach((p) => (pMap[p._id] = p));

  // Collect simplified settlements per group so clicking "Settle Up" targets the exact group
  const suggestedSettlements = [];
  groups.forEach((g) => {
    (g.pendingTransactions || []).forEach((t) => {
      suggestedSettlements.push({
        ...t,
        groupId: g._id,
        groupName: g.name,
        currency: g.currency || "INR",
        isDemo: g.isDemo,
      });
    });
  });

  const handleLoadDemo = async () => {
    await dataService.seedDemoData();
    await refresh();
    notify("Sample data loaded", "Explore Goa Trip, Flat 402 & Dinner Club with DEMO badges.", "info");
  };

  const recentExpenses = expenses.slice(0, 6);

  // Top spending insight
  const topCat = Object.entries(categories || {})
    .filter(([, amt]) => amt > 0)
    .sort((a, b) => b[1] - a[1])[0];

  return (
    <div className="space-y-6">
      {/* A. Welcome Hero Banner */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="hs-hero-banner rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-navy-950/15"
      >
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase bg-white/12 text-violet-200 border border-white/15 px-3 py-1 rounded-full">
              <IconSparkles size={12} /> Split Smart. Stay Sorted.
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome to Hisabify{primaryUser?.name && primaryUser.name !== "You" ? `, ${primaryUser.name}` : ""}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Track shared bills, split effortlessly in 4 ways, and settle group balances in the fewest payments — no signup required.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => openAddExpense()}
              className="bg-white text-navy-950 hover:bg-violet-50 font-semibold text-sm px-5 py-3 rounded-xl inline-flex items-center gap-2 shadow-lg transition active:scale-[0.98]"
            >
              <IconPlus size={16} className="text-violet-700" />
              Quick Add Expense
            </button>
            <button
              onClick={openCreateGroup}
              className="bg-white/12 hover:bg-white/20 text-white border border-white/20 font-semibold text-sm px-5 py-3 rounded-xl inline-flex items-center gap-2 backdrop-blur-xs transition"
            >
              <IconUsers size={16} />
              Create New Group
            </button>
          </div>
        </div>
      </motion.section>

      {/* B. Financial Overview Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <OverviewCard
          label="Total Expenses"
          value={formatMoney(stats.totalExpenses, currency)}
          sub={`${stats.expenseCount} expense${stats.expenseCount !== 1 ? "s" : ""} across ${stats.groupCount} group${stats.groupCount !== 1 ? "s" : ""}`}
          icon={<IconWallet size={19} />}
          accent="bg-violet-50 text-violet-700"
          delay={0.04}
        />
        <OverviewCard
          label="You Owe"
          value={formatMoney(stats.youOwe, currency)}
          sub={stats.youOwe > 0 ? "Pending settlements to pay" : "You don't owe anyone!"}
          icon={<IconArrowUpRight size={19} />}
          accent="bg-rose-50 text-rose-600"
          valueColor={stats.youOwe > 0 ? "text-rose-600" : "text-navy-950"}
          delay={0.08}
        />
        <OverviewCard
          label="You Are Owed"
          value={formatMoney(stats.youAreOwed, currency)}
          sub={stats.youAreOwed > 0 ? "Total receivable from groups" : "No pending receivables"}
          icon={<IconArrowDownLeft size={19} />}
          accent="bg-emerald-50 text-emerald-600"
          valueColor={stats.youAreOwed > 0 ? "text-emerald-600" : "text-navy-950"}
          delay={0.12}
        />
        <OverviewCard
          label="Net Balance"
          value={formatMoney(stats.netBalance, currency, { showSign: true })}
          sub={
            stats.netBalance > 0.01
              ? "Overall you're ahead"
              : stats.netBalance < -0.01
                ? "Overall you need to pay"
                : "All squared up!"
          }
          icon={<IconScale size={19} />}
          accent="bg-indigo-50 text-indigo-700"
          valueColor={
            stats.netBalance > 0.01
              ? "text-emerald-600"
              : stats.netBalance < -0.01
                ? "text-rose-600"
                : "text-navy-950"
          }
          delay={0.16}
        />
      </section>

      {/* Quick Actions Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Add Expense", desc: "Split a new bill", Icon: IconPlus, onClick: () => openAddExpense(), color: "text-violet-700 bg-violet-50" },
          { label: "Create Group", desc: "Trip, flat or family", Icon: IconUsers, onClick: openCreateGroup, color: "text-indigo-700 bg-indigo-50" },
          { label: "View Balances", desc: "See who owes whom", Icon: IconScale, to: "/balances", color: "text-sky-700 bg-sky-50" },
          {
            label: "Settle Up",
            desc: suggestedSettlements.length ? `${suggestedSettlements.length} pending` : "All settled",
            Icon: IconCheckCircle,
            onClick: () =>
              suggestedSettlements[0]
                ? openSettleModal(suggestedSettlements[0])
                : openSettleModal(),
            color: "text-emerald-700 bg-emerald-50",
          },
        ].map((action) => {
          const content = (
            <>
              <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${action.color}`}>
                <action.Icon size={17} />
              </span>
              <div className="min-w-0 text-left">
                <p className="text-sm font-semibold text-navy-950 truncate">{action.label}</p>
                <p className="text-[11px] text-slate-500 truncate">{action.desc}</p>
              </div>
            </>
          );
          if (action.to) {
            return (
              <Link
                key={action.label}
                to={action.to}
                className="hs-card hs-card-hover p-3.5 flex items-center gap-3"
              >
                {content}
              </Link>
            );
          }
          return (
            <button
              key={action.label}
              onClick={action.onClick}
              className="hs-card hs-card-hover p-3.5 flex items-center gap-3"
            >
              {content}
            </button>
          );
        })}
      </section>

      {/* Empty State when user has cleared demo & has no groups */}
      {groups.length === 0 && expenses.length === 0 ? (
        <EmptyState
          icon={<IconWallet size={26} />}
          title="Your Hisabify workspace is ready"
          description="Create your first group to start tracking shared expenses with friends, roommates, or family — or load sample demo data to explore charts and smart settlements."
          primaryAction={
            <button
              onClick={openCreateGroup}
              className="hs-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2"
            >
              <IconPlus size={16} /> Create First Group
            </button>
          }
          secondaryAction={
            <button
              onClick={handleLoadDemo}
              className="hs-btn-secondary px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2"
            >
              <IconSparkles size={15} className="text-violet-600" /> Load Sample Data
            </button>
          }
        />
      ) : (
        <>
          {/* E. Monthly Expense Summary & Category Breakdown */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 hs-card p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-navy-950">Monthly Expense Summary</h2>
                  <p className="text-xs text-slate-500">Spending trend over the last 6 months</p>
                </div>
                {topCat && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-violet-50 text-violet-700 px-3 py-1 rounded-full">
                    <IconTrendingUp size={13} />
                    Top: {topCat[0]} ({formatMoney(topCat[1], currency)})
                  </span>
                )}
              </div>
              <MonthlySpendingChart data={monthly} currency={currency} />
            </div>

            <div className="hs-card p-5 sm:p-6">
              <div className="mb-4">
                <h2 className="font-display text-lg font-bold text-navy-950">Category Breakdown</h2>
                <p className="text-xs text-slate-500">Where your shared money goes</p>
              </div>
              <CategoryDonutChart categories={categories} currency={currency} />
            </div>
          </section>

          {/* F. Who Owes Whom + D. Groups Overview */}
          <section className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Who Owes Whom */}
            <div className="lg:col-span-2 hs-card p-5 sm:p-6 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-navy-950">Who Owes Whom?</h2>
                  <p className="text-xs text-slate-500">Minimum suggested payments</p>
                </div>
                <Link to="/balances" className="text-xs font-semibold text-violet-600 hover:underline">
                  View all
                </Link>
              </div>

              {suggestedSettlements.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
                  <span className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                    <IconCheckCircle size={24} />
                  </span>
                  <p className="text-sm font-semibold text-navy-950">Everyone is settled up!</p>
                  <p className="text-xs text-slate-500 mt-1">No pending payments across any group.</p>
                </div>
              ) : (
                <div className="space-y-2.5 flex-1">
                  {suggestedSettlements.slice(0, 5).map((t, i) => {
                    const fromUser = pMap[t.from];
                    const toUser = pMap[t.to];
                    return (
                      <div
                        key={`${t.groupId}-${t.from}-${t.to}-${i}`}
                        className="p-3 rounded-xl bg-slate-50/90 border border-slate-100 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-950 flex-wrap">
                            <span className="truncate">{fromUser?.name || "Member"}</span>
                            <IconArrowRight size={12} className="text-violet-500 shrink-0" />
                            <span className="truncate">{toUser?.name || "Member"}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">{t.groupName}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-bold text-navy-950 tabular-nums">
                            {formatMoney(t.amount, t.currency)}
                          </span>
                          <button
                            onClick={() => openSettleModal(t)}
                            className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white transition"
                          >
                            Settle
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* D. Groups Section */}
            <div className="lg:col-span-3 hs-card p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-navy-950">Your Groups</h2>
                  <p className="text-xs text-slate-500">{groups.length} active shared group{groups.length !== 1 ? "s" : ""}</p>
                </div>
                <Link to="/groups" className="text-xs font-semibold text-violet-600 hover:underline">
                  Manage groups
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {groups.slice(0, 4).map((g) => (
                  <Link
                    key={g._id}
                    to={`/groups/${g._id}`}
                    className="p-4 rounded-2xl border border-slate-200/80 bg-white hover:border-violet-300 hover:shadow-md transition-all flex flex-col gap-3 group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center shrink-0 group-hover:bg-violet-600 group-hover:text-white transition">
                          <GroupIcon name={g.icon} size={18} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-bold text-navy-950 truncate">{g.name}</h3>
                            {g.isDemo && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">
                                Demo
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {g.members.length} members · {g.expenseCount} exp.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="flex -space-x-2">
                        {g.members.slice(0, 4).map((m) => (
                          <Avatar key={m._id} name={m.name} color={m.color} size="xs" ring />
                        ))}
                        {g.members.length > 4 && (
                          <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 text-[10px] font-semibold flex items-center justify-center ring-2 ring-white">
                            +{g.members.length - 4}
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-slate-400 font-medium">Total {formatMoney(g.totalSpent, g.currency)}</p>
                        <p
                          className={`text-xs font-mono font-bold tabular-nums ${
                            g.userBalance > 0.01
                              ? "text-emerald-600"
                              : g.userBalance < -0.01
                                ? "text-rose-600"
                                : "text-slate-500"
                          }`}
                        >
                          {Math.abs(g.userBalance) <= 0.01
                            ? "Settled"
                            : g.userBalance > 0
                              ? `+${formatMoney(g.userBalance, g.currency)}`
                              : formatMoney(g.userBalance, g.currency)}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* C. Recent Transactions */}
          <section className="hs-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-950">Recent Transactions</h2>
                <p className="text-xs text-slate-500">Latest expenses recorded across your groups</p>
              </div>
              <Link to="/expenses" className="text-xs font-semibold text-violet-600 hover:underline">
                View all expenses
              </Link>
            </div>

            {recentExpenses.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">No expenses yet. Click "Add Expense" to log your first bill.</p>
            ) : (
              <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 pr-4">Expense</th>
                      <th className="py-2.5 pr-4">Group</th>
                      <th className="py-2.5 pr-4">Paid By</th>
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 pr-4">Split</th>
                      <th className="py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recentExpenses.map((exp) => {
                      const meta = getCategoryMeta(exp.category);
                      const grp = exp.group;
                      const gCurrency = grp?.currency || currency;
                      return (
                        <tr key={exp._id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-3">
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                style={{ backgroundColor: meta.bg, color: meta.color }}
                              >
                                <meta.Icon size={16} />
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="text-sm font-semibold text-navy-950 truncate max-w-[200px]">
                                    {exp.description}
                                  </p>
                                  {exp.isDemo && (
                                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                      Demo
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-400">{meta.label}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-4">
                            <Link
                              to={`/groups/${getId(grp)}`}
                              className="text-xs font-medium text-violet-700 hover:underline"
                            >
                              {grp?.name || "Group"}
                            </Link>
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2">
                              <Avatar name={exp.paidBy?.name} color={exp.paidBy?.color} size="xs" />
                              <span className="text-xs font-medium text-slate-700">
                                {getId(exp.paidBy) === primaryUser?._id ? "You" : exp.paidBy?.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-500">
                            {formatShortDate(exp.date || exp.createdAt)}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              {exp.splitType || "EQUAL"}
                            </span>
                          </td>
                          <td className="py-3 text-right font-mono text-sm font-bold text-navy-950 tabular-nums">
                            {formatMoney(exp.amount, gCurrency)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function OverviewCard({ label, value, sub, icon, accent, valueColor = "text-navy-950", delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className="hs-card hs-card-hover p-5 flex flex-col justify-between gap-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${accent}`}>{icon}</span>
      </div>
      <div>
        <p className={`font-mono text-2xl font-bold tracking-tight tabular-nums ${valueColor}`}>{value}</p>
        <p className="text-xs text-slate-400 mt-1">{sub}</p>
      </div>
    </motion.div>
  );
}
