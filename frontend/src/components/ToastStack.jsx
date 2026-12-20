import { motion, AnimatePresence } from "framer-motion";
import { useHisabify } from "../context/HisabifyContext";
import { IconCheck, IconInfo, IconX } from "./Icons";

export default function ToastStack() {
  const { toasts, dismissToast } = useHisabify();

  return (
    <div className="fixed top-4 right-4 z-[120] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => {
          const isError = t.tone === "error";
          const isInfo = t.tone === "info";
          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 40, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-auto bg-white border border-slate-200 rounded-2xl shadow-xl shadow-navy-950/10 p-3.5 flex items-start gap-3"
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  isError
                    ? "bg-rose-50 text-rose-600"
                    : isInfo
                      ? "bg-violet-50 text-violet-600"
                      : "bg-emerald-50 text-emerald-600"
                }`}
              >
                {isError ? <IconX size={16} /> : isInfo ? <IconInfo size={16} /> : <IconCheck size={16} />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-navy-950 leading-snug">{t.title}</p>
                {t.message && <p className="text-xs text-slate-500 mt-0.5">{t.message}</p>}
              </div>
              <button
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-slate-700 p-0.5 transition"
                aria-label="Dismiss notification"
              >
                <IconX size={14} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
