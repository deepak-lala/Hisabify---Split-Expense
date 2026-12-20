export const CURRENCY_SYMBOLS = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

export function getCurrencySymbol(code = "INR") {
  return CURRENCY_SYMBOLS[code] || "₹";
}

export function formatMoney(amount, currency = "INR", { showSign = false } = {}) {
  const num = Number(amount) || 0;
  const abs = Math.abs(num);
  const symbol = getCurrencySymbol(currency);
  const locale = currency === "INR" ? "en-IN" : "en-US";
  const formatted = abs.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (showSign) {
    if (num > 0.005) return `+${symbol}${formatted}`;
    if (num < -0.005) return `-${symbol}${formatted}`;
  }
  return `${num < -0.005 ? "-" : ""}${symbol}${formatted}`;
}

export function formatShortDate(dateValue) {
  if (!dateValue) return "—";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function toInputDate(dateValue) {
  const d = dateValue ? new Date(dateValue) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
