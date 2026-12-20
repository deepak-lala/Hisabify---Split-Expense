import { Link } from "react-router-dom";
import { useHisabify } from "../context/HisabifyContext";
import { formatMoney } from "../utils/currency";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import {
  GroupIcon,
  IconArrowRight,
  IconCheckCircle,
  IconScale,
  IconSparkles,
} from "../components/Icons";

export default function Balances() {
  const { workspace, loading, openSettleModal, openAddExpense } = useHisabify();

  if (loading || !workspace) {
    return <div className="h-72 rounded-2xl bg-slate-200/70 animate-pulse" />;
  }

  const { primaryUser, participants, groups, globalBalances, stats } = workspace;
  const currency = primaryUser?.defaultCurrency || "INR";
  const pMap = {};
  participants.forEach((p) => (pMap[p._id] = p));

  const groupsWithDebts = groups.filter((g) => (g.pendingTransactions || []).length > 0);
  const totalPendingPayments = groupsWithDebts.reduce(
    (sum, g) => sum + (g.pendingTransactions || []).length,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-navy-950">Balances &amp; Settlements</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Individual net balances and the minimum payments needed to settle up.
          </p>
        </div>
        {groupsWithDebts.length > 0 && (
          <button
            onClick={() =>
              openSettleModal({
                ...groupsWithDebts[0].pendingTransactions[0],
                groupId: groupsWithDebts[0]._id,
              })
            }
            className="hs-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2"
          >
            <IconCheckCircle size={16} /> Record Settlement
          </button>
        )}
      </div>

      {/* Top KPI summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="hs-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">You Owe</p>
          <p className="font-mono text-2xl font-bold text-rose-600 tabular-nums mt-1">
            {formatMoney(stats.youOwe, currency)}
          </p>
        </div>
        <div className="hs-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">You Are Owed</p>
          <p className="font-mono text-2xl font-bold text-emerald-600 tabular-nums mt-1">
            {formatMoney(stats.youAreOwed, currency)}
          </p>
        </div>
        <div className="hs-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Suggested Payments</p>
          <p className="font-mono text-2xl font-bold text-violet-700 tabular-nums mt-1">
            {totalPendingPayments}
          </p>
        </div>
      </div>

      {/* Individual Net Balances */}
      <section className="hs-card p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold text-navy-950 mb-4">Net Balances by Participant</h2>
        {participants.length === 0 ? (
          <p className="text-sm text-slate-400">No participants yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {participants.map((p) => {
              const bal = globalBalances[p._id] || 0;
              const isYou = p._id === primaryUser?._id;
              return (
                <div
                  key={p._id}
                  className="p-4 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={p.name} color={p.color} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy-950 truncate">
                        {isYou ? `${p.name} (You)` : p.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {bal > 0.01 ? "should receive" : bal < -0.01 ? "needs to pay" : "all settled"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                      bal > 0.01 ? "text-emerald-600" : bal < -0.01 ? "text-rose-600" : "text-slate-500"
                    }`}
                  >
                    {formatMoney(bal, currency, { showSign: true })}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Group-by-group Smart Settlement Plan */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <IconSparkles size={18} className="text-violet-600" />
          <h2 className="font-display text-lg font-bold text-navy-950">Smart Settlement Plan</h2>
        </div>

        {groups.length === 0 ? (
          <EmptyState
            icon={<IconScale size={24} />}
            title="No balances to calculate yet"
            description="Once you add expenses in a group, Hisabify automatically calculates the minimum payments needed to settle everyone up."
            primaryAction={
              <button onClick={() => openAddExpense()} className="hs-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold">
                Add Expense
              </button>
            }
          />
        ) : groupsWithDebts.length === 0 ? (
          <div className="hs-card p-8 text-center space-y-2">
            <span className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 inline-flex items-center justify-center mb-1">
              <IconCheckCircle size={26} />
            </span>
            <h3 className="font-display text-lg font-bold text-navy-950">Every group is fully settled!</h3>
            <p className="text-sm text-slate-500">Zero pending payments across all {groups.length} groups.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {groupsWithDebts.map((g) => (
              <div key={g._id} className="hs-card p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <Link to={`/groups/${g._id}`} className="flex items-center gap-2.5 group min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center shrink-0">
                      <GroupIcon name={g.icon} size={17} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-display text-sm font-bold text-navy-950 group-hover:text-violet-700 truncate">
                        {g.name}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {g.pendingTransactions.length} payment{g.pendingTransactions.length !== 1 ? "s" : ""} to clear
                      </p>
                    </div>
                  </Link>
                  {g.isDemo && (
                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                      Demo
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {g.pendingTransactions.map((t, i) => (
                    <div
                      key={`${t.from}-${t.to}-${i}`}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100"
                    >
                      <div className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
                        <Avatar name={pMap[t.from]?.name} color={pMap[t.from]?.color} size="xs" />
                        <span className="font-semibold text-navy-950 truncate">{pMap[t.from]?.name}</span>
                        <IconArrowRight size={13} className="text-violet-500 shrink-0" />
                        <span className="font-semibold text-navy-950 truncate">{pMap[t.to]?.name}</span>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="font-mono text-xs sm:text-sm font-bold text-navy-950 tabular-nums">
                          {formatMoney(t.amount, g.currency)}
                        </span>
                        <button
                          onClick={() => openSettleModal({ ...t, groupId: g._id })}
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition"
                        >
                          Settle
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
