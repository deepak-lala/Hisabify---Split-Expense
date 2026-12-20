export default function Avatar({ name = "?", color = "#6D28D9", size = "md", ring = false }) {
  const sizes = {
    xs: "w-6 h-6 text-[10px]",
    sm: "w-7 h-7 text-xs",
    md: "w-9 h-9 text-xs",
    lg: "w-11 h-11 text-sm",
  };
  const initials = String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full font-semibold text-white shrink-0 select-none ${
        sizes[size] || sizes.md
      } ${ring ? "ring-2 ring-white" : ""}`}
      style={{ backgroundColor: color || "#6D28D9" }}
      title={name}
    >
      {initials || "?"}
    </span>
  );
}
