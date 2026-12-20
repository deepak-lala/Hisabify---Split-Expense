import { useState } from "react";
import { motion } from "framer-motion";
import { formatMoney, getCurrencySymbol } from "../utils/currency";
import { getCategoryMeta } from "./Icons";

/**
 * Responsive Monthly Spending Bar Chart (zero dependencies, crisp SVG + hover tooltips)
 */
export function MonthlySpendingChart({ data = [], currency = "INR" }) {
  const [hovered, setHovered] = useState(null);
  const maxVal = Math.max(...data.map((d) => d.total), 100);
  const hasAny = data.some((d) => d.total > 0);
  const sym = getCurrencySymbol(currency);

  if (!hasAny) {
    return (
      <div className="h-52 flex items-center justify-center text-sm text-slate-400">
        Add expenses to view your 6-month spending trend.
      </div>
    );
  }

  return (
    <div className="pt-2">
      <div className="flex items-end justify-between gap-2 sm:gap-4 h-48 px-1">
        {data.map((item, idx) => {
          const pct = Math.max((item.total / maxVal) * 100, item.total > 0 ? 8 : 3);
          const isHovered = hovered === idx;
          return (
            <div
              key={item.key}
              className="flex-1 flex flex-col items-center justify-end h-full relative group"
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
            >
              {isHovered && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="absolute -top-2 -translate-y-full z-10 whitespace-nowrap bg-navy-950 text-white text-[11px] font-medium px-2.5 py-1.5 rounded-lg shadow-lg pointer-events-none"
                >
                  <div className="font-mono font-semibold tabular-nums">{formatMoney(item.total, currency)}</div>
                  <div className="text-slate-300 text-[10px]">{item.count} expense{item.count !== 1 ? "s" : ""}</div>
                </motion.div>
              )}

              <div className="w-full max-w-[44px] h-full flex items-end justify-center">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${pct}%` }}
                  transition={{ duration: 0.5, delay: idx * 0.05, ease: "easeOut" }}
                  className={`w-full rounded-t-xl transition-all duration-200 ${
                    item.total === 0
                      ? "bg-slate-100"
                      : isHovered
                        ? "bg-gradient-to-t from-violet-700 via-violet-500 to-indigo-400 shadow-lg shadow-violet-500/30"
                        : "bg-gradient-to-t from-navy-900 via-violet-600 to-violet-400"
                  }`}
                />
              </div>

              <span className="mt-2.5 text-xs font-medium text-slate-500">{item.label}</span>
              <span className="text-[10px] font-mono text-slate-400 tabular-nums hidden sm:block">
                {item.total >= 1000 ? `${sym}${(item.total / 1000).toFixed(1)}k` : item.total > 0 ? `${sym}${Math.round(item.total)}` : "—"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Interactive Category Donut Chart + Breakdown List
 */
export function CategoryDonutChart({ categories = {}, currency = "INR" }) {
  const [hovered, setHovered] = useState(null);
  const entries = Object.entries(categories)
    .filter(([, amt]) => Number(amt) > 0)
    .sort((a, b) => b[1] - a[1]);

  const total = entries.reduce((s, [, amt]) => s + Number(amt), 0);

  if (total <= 0) {
    return (
      <div className="h-52 flex items-center justify-center text-sm text-slate-400">
        Category breakdown will appear once you add expenses.
      </div>
    );
  }

  const size = 168;
  const stroke = 24;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const slices = entries.map(([cat, amt]) => {
    const meta = getCategoryMeta(cat);
    const ratio = amt / total;
    const dash = ratio * circumference;
    const slice = {
      cat,
      amt,
      meta,
      pct: Math.round(ratio * 100),
      dash,
      offset,
    };
    offset += dash;
    return slice;
  });

  const active = hovered !== null ? slices[hovered] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#F1F5F9"
            strokeWidth={stroke}
          />
          {slices.map((s, i) => (
            <motion.circle
              key={s.cat}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={s.meta.color}
              strokeWidth={hovered === i ? stroke + 4 : stroke}
              strokeDasharray={`${s.dash} ${circumference - s.dash}`}
              strokeDashoffset={-s.offset}
              initial={{ opacity: 0 }}
              animate={{ opacity: hovered === null || hovered === i ? 1 : 0.45 }}
              transition={{ duration: 0.25 }}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
          <span className="text-[11px] font-medium text-slate-400">
            {active ? active.cat : "Total"}
          </span>
          <span className="font-mono text-sm font-bold text-navy-950 tabular-nums mt-0.5">
            {active ? `${active.pct}%` : formatMoney(total, currency)}
          </span>
          {active && (
            <span className="text-[10px] font-mono text-slate-500 tabular-nums">
              {formatMoney(active.amt, currency)}
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {slices.slice(0, 6).map((s, i) => (
          <div
            key={s.cat}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition cursor-default ${
              hovered === i ? "bg-violet-50" : "hover:bg-slate-50"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: s.meta.color }}
              />
              <span className="text-sm font-medium text-slate-700 truncate">{s.cat}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-slate-400 font-medium">{s.pct}%</span>
              <span className="text-sm font-mono font-semibold text-navy-950 tabular-nums">
                {formatMoney(s.amt, currency)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Circular Settlement Progress Ring for Group Detail
 */
export function SettlementRing({ percent = 0, fullySettled = false }) {
  const size = 96;
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="hs-ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6D28D9" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#EDE9FE" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={fullySettled ? "#10B981" : "url(#hs-ring-grad)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.7, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-lg font-bold text-navy-950 tabular-nums">{percent}%</span>
        <span className="text-[10px] text-slate-400 font-medium">settled</span>
      </div>
    </div>
  );
}
