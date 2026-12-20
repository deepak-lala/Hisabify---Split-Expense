import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { dataService, detectBackendMode } from "../utils/dataService";
import socket from "../utils/socket";

const HisabifyContext = createContext(null);

export function HisabifyProvider({ children }) {
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState("local");
  const [backendIssue, setBackendIssue] = useState(null);
  const [toasts, setToasts] = useState([]);

  // Global modal controllers
  const [expenseModal, setExpenseModal] = useState({ open: false, groupId: null, expense: null });
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [settleModal, setSettleModal] = useState({ open: false, preset: null });

  const notify = useCallback((title, message = "", tone = "success") => {
    const id = `${Date.now()}_${Math.random()}`;
    setToasts((prev) => [...prev, { id, title, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const data = await dataService.loadWorkspace();
      setWorkspace(data);
      setMode(data.mode || "local");
      setBackendIssue(data.backendIssue || null);
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || "Unexpected error while loading workspace";
      setError(msg);
      notify("Could not load workspace", msg, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const detected = await detectBackendMode();
        if (!mounted) return;
        setMode(detected);
        await refresh();
      } catch (err) {
        if (!mounted) return;
        const msg = err?.message || "Failed to initialize workspace";
        setError(msg);
        setLoading(false);
        notify("Could not load workspace", msg, "error");
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refresh, notify]);

  // Real-time Socket.IO sync whenever connected to live backend API
  useEffect(() => {
    if (mode !== "api") {
      if (socket.connected) socket.disconnect();
      return;
    }

    if (!socket.connected) socket.connect();
    const userId = workspace?.primaryUser?._id;
    if (userId) socket.emit("user:register", { userId });

    const onWorkspaceUpdated = () => {
      refresh();
    };
    const onPaymentReceived = (data) => {
      notify(
        `${data.fromName} paid you`,
        `${data.currencySymbol || "₹"}${Number(data.amount).toFixed(2)} in "${data.groupName}"`,
        "success"
      );
      refresh();
    };

    socket.on("workspace:updated", onWorkspaceUpdated);
    socket.on("notification:paymentReceived", onPaymentReceived);

    return () => {
      socket.off("workspace:updated", onWorkspaceUpdated);
      socket.off("notification:paymentReceived", onPaymentReceived);
    };
  }, [mode, workspace?.primaryUser?._id, refresh, notify]);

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

  const retryConnection = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detected = await detectBackendMode();
      setMode(detected);
      await refresh();
    } catch (err) {
      const msg = err?.message || "Failed to reconnect";
      setError(msg);
      setLoading(false);
      notify("Connection failed", msg, "error");
    }
  }, [refresh, notify]);

  const value = {
    workspace,
    loading,
    error,
    mode,
    backendIssue,
    refresh,
    retryConnection,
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
