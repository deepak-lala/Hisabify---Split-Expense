import { useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useHisabify } from "../context/HisabifyContext";
import { dataService } from "../utils/dataService";
import HisabifyLogo from "./HisabifyLogo";
import Avatar from "./Avatar";
import AddExpenseModal from "./AddExpenseModal";
import CreateGroupModal from "./CreateGroupModal";
import SettleUpModal from "./SettleUpModal";
import ToastStack from "./ToastStack";
import {
  IconActivity,
  IconCheck,
  IconDashboard,
  IconEdit,
  IconInfo,
  IconMenu,
  IconPlus,
  IconReceipt,
  IconScale,
  IconSparkles,
  IconUsers,
  IconX,
} from "./Icons";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", Icon: IconDashboard, end: true },
  { to: "/groups", label: "My Groups", Icon: IconUsers },
  { to: "/expenses", label: "All Expenses", Icon: IconReceipt },
  { to: "/balances", label: "Balances", Icon: IconScale },
  { to: "/activity", label: "Activity", Icon: IconActivity },
  { to: "/about", label: "About Hisabify", Icon: IconInfo },
];

export default function AppLayout({ children }) {
  const { workspace, mode, backendIssue, retryConnection, refresh, notify, openAddExpense, openCreateGroup } = useHisabify();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const location = useLocation();

  const primaryUser = workspace?.primaryUser;
  const hasDemo = workspace?.hasDemoData;

  const saveProfileName = async () => {
    if (!nameDraft.trim()) {
      setEditingName(false);
      return;
    }
    await dataService.updateProfile({ name: nameDraft.trim() });
    await refresh();
    setEditingName(false);
    notify("Profile updated", `Your display name is now "${nameDraft.trim()}".`);
  };

  const handleClearDemo = async () => {
    await dataService.clearDemoData();
    await refresh();
    notify("Demo data cleared", "You're starting fresh with a clean workspace.", "info");
  };

  const sidebarContent = (onNavigate) => (
    <div className="flex flex-col h-full text-slate-200">
      <div className="px-5 pt-6 pb-5">
        <Link to="/" onClick={onNavigate} className="inline-block">
          <HisabifyLogo size="md" variant="light" showTagline />
        </Link>
      </div>

      <div className="px-4 mb-4">
        <button
          onClick={() => {
            onNavigate?.();
            openAddExpense();
          }}
          className="w-full hs-btn-primary py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2"
        >
          <IconPlus size={16} />
          Add Expense
        </button>
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? "bg-violet-600/90 text-white shadow-lg shadow-violet-950/40"
                  : "text-slate-300 hover:text-white hover:bg-white/8"
              }`
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Primary Profile Card (No Login Required!) */}
      <div className="p-4 mt-auto border-t border-white/10 space-y-3">
        <div className="bg-white/6 border border-white/10 rounded-xl p-3">
          {editingName ? (
            <div className="flex items-center gap-1.5">
              <input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && saveProfileName()}
                className="flex-1 min-w-0 bg-navy-950/80 border border-violet-400/50 rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
                autoFocus
              />
              <button
                onClick={saveProfileName}
                className="p-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-500"
                title="Save name"
              >
                <IconCheck size={13} />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar name={primaryUser?.name || "You"} color={primaryUser?.color || "#6D28D9"} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{primaryUser?.name || "You"}</p>
                  <p className="text-[10px] text-slate-400 truncate">Instant workspace · No login</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setNameDraft(primaryUser?.name || "You");
                  setEditingName(true);
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition"
                title="Edit your display name"
              >
                <IconEdit size={13} />
              </button>
            </div>
          )}
        </div>

        <p className="text-[10px] text-center text-slate-400/80 leading-relaxed">
          Developed by <span className="text-slate-200 font-medium">Deepak Gupta</span>
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F6FB] text-navy-950">
      <ToastStack />
      <AddExpenseModal />
      <CreateGroupModal />
      <SettleUpModal />

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 hs-sidebar z-30 border-r border-white/5">
        {sidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-navy-950/60 backdrop-blur-xs z-40 lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="fixed inset-y-0 left-0 w-72 hs-sidebar z-50 lg:hidden shadow-2xl"
            >
              <button
                onClick={() => setMobileOpen(false)}
                className="absolute top-4 right-4 p-2 rounded-xl text-slate-300 hover:bg-white/10"
                aria-label="Close menu"
              >
                <IconX size={18} />
              </button>
              {sidebarContent(() => setMobileOpen(false))}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:bg-slate-100 transition"
              aria-label="Open navigation"
            >
              <IconMenu size={20} />
            </button>
            <div className="lg:hidden">
              <Link to="/">
                <HisabifyLogo size="sm" variant="dark" />
              </Link>
            </div>
            <div className="hidden lg:flex items-center gap-2 text-sm text-slate-500">
              <span className="font-display font-bold text-navy-950">
                {NAV_ITEMS.find((n) =>
                  n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)
                )?.label || "Group Details"}
              </span>
              <span className="text-slate-300">•</span>
              <span className="text-xs text-slate-400">Split Smart. Stay Sorted.</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                mode === "api"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-violet-50 text-violet-700 border-violet-200"
              }`}
              title={
                mode === "api"
                  ? "Connected to MongoDB backend API"
                  : "Saved automatically in your browser (connect MongoDB anytime)"
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  mode === "api" ? "bg-emerald-500" : "bg-violet-500"
                }`}
              />
              {mode === "api" ? "Live Sync" : "Local Storage"}
            </span>

            <button
              onClick={openCreateGroup}
              className="hidden sm:inline-flex hs-btn-secondary items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold"
            >
              <IconUsers size={14} />
              New Group
            </button>
            <button
              onClick={() => openAddExpense()}
              className="hs-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold"
            >
              <IconPlus size={14} />
              <span className="hidden sm:inline">Add Expense</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </header>

        {/* Notice when VITE_API_URL is configured but unreachable/DB disconnected */}
        {backendIssue && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>{backendIssue}</span>
            <button
              onClick={retryConnection}
              className="font-semibold underline underline-offset-2 hover:text-navy-950 shrink-0"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* Optional subtle Demo Data Banner */}
        {hasDemo && (
          <div className="bg-violet-50/90 border-b border-violet-200/70 px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-violet-800">
              <IconSparkles size={14} className="text-violet-600 shrink-0" />
              <span>
                You're viewing clearly labeled <strong>DEMO</strong> sample data so you can explore charts and settlements right away.
              </span>
            </div>
            <button
              onClick={handleClearDemo}
              className="font-semibold text-violet-700 hover:text-navy-950 underline underline-offset-2 shrink-0"
            >
              Clear Demo Data
            </button>
          </div>
        )}

        {/* Main Page Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 lg:pb-10">
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200/80 bg-white/70 px-4 sm:px-6 lg:px-8 py-7 pb-24 lg:pb-7">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-lg">
              <HisabifyLogo size="sm" variant="dark" showTagline />
              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                Hisabify makes shared expenses simple, transparent and stress-free. Manage groups, split bills and settle balances effortlessly.
              </p>
            </div>
            <div className="flex flex-col md:items-end gap-1 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-4 font-medium text-slate-600">
                <Link to="/" className="hover:text-violet-600 transition">Dashboard</Link>
                <Link to="/groups" className="hover:text-violet-600 transition">Groups</Link>
                <Link to="/expenses" className="hover:text-violet-600 transition">Expenses</Link>
                <Link to="/balances" className="hover:text-violet-600 transition">Balances</Link>
                <Link to="/about" className="hover:text-violet-600 transition">About</Link>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Developed by <span className="font-semibold text-slate-600">Deepak Gupta</span> · © {new Date().getFullYear()} Hisabify
              </p>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center justify-around">
        {[
          { to: "/", label: "Home", Icon: IconDashboard, end: true },
          { to: "/groups", label: "Groups", Icon: IconUsers },
          { to: "/expenses", label: "Expenses", Icon: IconReceipt },
          { to: "/balances", label: "Balances", Icon: IconScale },
          { to: "/activity", label: "Activity", Icon: IconActivity },
        ].map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold transition ${
                isActive ? "text-violet-700 bg-violet-50" : "text-slate-500"
              }`
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
