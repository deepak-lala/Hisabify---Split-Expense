import { motion } from "framer-motion";

export default function HisabifyLogo({ size = "md", variant = "dark", showTagline = false, showText = true }) {
  const sizes = {
    sm: { icon: 30, text: "text-lg", sub: "text-[10px]" },
    md: { icon: 36, text: "text-xl", sub: "text-[11px]" },
    lg: { icon: 44, text: "text-2xl", sub: "text-xs" },
  };
  const s = sizes[size] || sizes.md;
  const isLightText = variant === "light";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <motion.div
        whileHover={{ scale: 1.05 }}
        transition={{ type: "spring", stiffness: 360, damping: 20 }}
        className="shrink-0"
      >
        <svg
          width={s.icon}
          height={s.icon}
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`hs-bg-${variant}`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={isLightText ? "#4C1D95" : "#0B1020"} />
              <stop offset="55%" stopColor={isLightText ? "#6D28D9" : "#2E1065"} />
              <stop offset="100%" stopColor={isLightText ? "#8B5CF6" : "#6D28D9"} />
            </linearGradient>
            <linearGradient id={`hs-bar-${variant}`} x1="20" y1="32" x2="44" y2="32" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C4B5FD" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#hs-bg-${variant})`} />
          <rect
            x="1.5"
            y="1.5"
            width="61"
            height="61"
            rx="14.5"
            stroke="#C4B5FD"
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />
          <rect x="17" y="15" width="8.5" height="34" rx="4.25" fill="#FFFFFF" />
          <rect x="38.5" y="15" width="8.5" height="34" rx="4.25" fill="#FFFFFF" />
          <rect x="21" y="27.75" width="22" height="8.5" rx="4.25" fill={`url(#hs-bar-${variant})`} />
          <circle cx="32" cy="32" r="2.2" fill="#0B1020" />
        </svg>
      </motion.div>
      {showText && (
        <div className="leading-tight">
          <span
            className={`font-display font-extrabold tracking-tight block ${s.text} ${
              isLightText ? "text-white" : "text-navy-950"
            }`}
          >
            Hisab<span className={isLightText ? "text-violet-300" : "text-violet-600"}>ify</span>
          </span>
          {showTagline && (
            <span
              className={`block font-medium tracking-wide ${s.sub} ${
                isLightText ? "text-slate-300/80" : "text-slate-500"
              }`}
            >
              Split Smart. Stay Sorted.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
