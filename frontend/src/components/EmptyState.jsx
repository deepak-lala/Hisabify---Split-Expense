import { motion } from "framer-motion";

export default function EmptyState({ icon, title, description, primaryAction, secondaryAction }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="hs-card px-6 py-12 text-center flex flex-col items-center"
    >
      <div className="w-14 h-14 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center mb-4 border border-violet-100">
        {icon}
      </div>
      <h3 className="font-display text-lg font-bold text-navy-950">{title}</h3>
      <p className="text-sm text-slate-500 max-w-md mt-1.5 leading-relaxed">{description}</p>
      {(primaryAction || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
          {primaryAction}
          {secondaryAction}
        </div>
      )}
    </motion.div>
  );
}
