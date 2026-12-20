import { Link } from "react-router-dom";
import HisabifyLogo from "../components/HisabifyLogo";
import {
  IconCheckCircle,
  IconScale,
  IconSparkles,
  IconTrendingUp,
  IconUsers,
  IconWallet,
} from "../components/Icons";

const FEATURES = [
  {
    title: "Instant Access, Zero Login",
    desc: "Open Hisabify and start splitting immediately — no signup walls, passwords, or registration popups.",
    Icon: IconSparkles,
  },
  {
    title: "4 Accurate Split Modes",
    desc: "Split equally, by exact custom amounts, percentages, or shares with integer-paise precision so every split sums to 100%.",
    Icon: IconScale,
  },
  {
    title: "Smart Debt Simplification",
    desc: "Automatically calculates the minimum number of transactions needed to settle everyone's balances cleanly.",
    Icon: IconCheckCircle,
  },
  {
    title: "Groups & Participants",
    desc: "Manage trips, roommates, families, and clubs with multi-currency support (INR, USD, EUR, GBP).",
    Icon: IconUsers,
  },
  {
    title: "Monthly Insights & Reports",
    desc: "Visualize spending trends, category breakdowns, and export clean CSV expense reports anytime.",
    Icon: IconTrendingUp,
  },
  {
    title: "Cloud + Local Resilience",
    desc: "Powered by Express & MongoDB with real-time sync, plus automatic browser persistence when offline.",
    Icon: IconWallet,
  },
];

export default function About() {
  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Brand Hero */}
      <section className="hs-hero-banner rounded-3xl p-7 sm:p-10 text-white shadow-xl shadow-navy-950/15">
        <div className="relative z-10 space-y-5 max-w-2xl">
          <HisabifyLogo size="lg" variant="light" showTagline />
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight pt-1">
            Making shared expenses simple, transparent, and stress-free.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Hisabify is a smart and simple expense-sharing application that helps friends, roommates, families and travel groups manage shared expenses without confusion.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              to="/"
              className="bg-white text-navy-950 hover:bg-violet-50 font-semibold text-sm px-5 py-2.5 rounded-xl transition"
            >
              Go to Dashboard
            </Link>
            <Link
              to="/groups"
              className="bg-white/12 hover:bg-white/20 text-white border border-white/20 font-semibold text-sm px-5 py-2.5 rounded-xl transition"
            >
              Explore My Groups
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-navy-950">Why Hisabify?</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map(({ title, desc, Icon }) => (
            <div key={title} className="hs-card hs-card-hover p-5 space-y-2.5">
              <span className="w-10 h-10 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
                <Icon size={19} />
              </span>
              <h3 className="font-display text-base font-bold text-navy-950">{title}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Developer Credit Card */}
      <section className="hs-card p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-600">Creator &amp; Engineering</p>
          <h2 className="font-display text-xl font-bold text-navy-950">Designed &amp; Developed by Deepak Gupta</h2>
          <p className="text-sm text-slate-500 max-w-xl leading-relaxed">
            Hisabify makes shared expenses simple, transparent and stress-free. Manage groups, split bills and settle balances effortlessly.
          </p>
        </div>
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-navy-900 to-violet-600 text-white font-display font-extrabold text-xl flex items-center justify-center shrink-0 shadow-lg">
          DG
        </div>
      </section>
    </div>
  );
}
