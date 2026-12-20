import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { dataService, detectBackendMode } from "../utils/dataService";

const HisabifyContext = createContext(null);

export function HisabifyProvider({ children }) {
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("local");
  const [toasts, setToasts] = useState([]);

  // Global modal controllers (accessible from sidebar, topbar, dashboard, any page)
  const [expenseModal, setExpenseModal] = useState({ open: false, groupId: null, expense: null });
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [settleModal, setSettleModal] = useState({ open: false, preset: null });

  const notify = useCallback((title, message = "", tone = "success") => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev, { id, title, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await dataService.loadWorkspace();
      setWorkspace(data);
      setMode(data.mode || "local");
    } catch (err) {
      notify("Could not load workspace", err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const detected = await detectBackendMode();
      if (!mounted) return;
      setMode(detected);
      await refresh();
    })();
    return () => {
      mounted = false;
    };
  }, [refresh]);

  const openAddExpense = useCallback((groupId = null, expense = null) => {
    setExpenseModal({ open: true, groupId, expense });
  }, []);

  const closeExpenseModal = useCallback(() => {
    setExpenseModal({ open: false, groupId: null, expense: null });
  }, []);

  const openCreateGroup = useCallback(() => setGroupModalOpen(true), []);
  const closeCreateGroup = useCallback(() => setGroupModalOpen(false), []);

  const openSettleModal = useCallback((preset = null) => {
    setSettleModal({ open: true, preset });
  }, []);

  const closeSettleModal = useCallback(() => {
    setSettleModal({ open: false, preset: null });
  }, []);

  const value = {
    workspace,
    loading,
    mode,
    refresh,
    toasts,
    notify,
    dismissToast,
    expenseModal,
    openAddExpense,
    closeExpenseModal,
    groupModalOpen,
    openCreateGroup,
    closeCreateGroup,
    settleModal,
    openSettleModal,
    closeSettleModal,
  };

  return <HisabifyContext.Provider value={value}>{children}</HisabifyContext.Provider>;
}

export function useHisabify() {
  const ctx = useContext(HisabifyContext);
  if (!ctx) throw new Error("useHisabify must be used inside HisabifyProvider");
  return ctx;
}
