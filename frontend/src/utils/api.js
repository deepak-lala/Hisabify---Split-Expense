import axios from "axios";

function normalizeApiUrl(raw) {
  const cleaned = String(raw || "").trim().replace(/\/+$/, "");
  if (!cleaned) return "";
  return cleaned.endsWith("/api") ? cleaned : `${cleaned}/api`;
}

export const CONFIGURED_API_URL = normalizeApiUrl(import.meta.env.VITE_API_URL);

export const CONFIGURED_SOCKET_URL = (() => {
  const explicit = String(import.meta.env.VITE_SOCKET_URL || "").trim().replace(/\/+$/, "");
  if (explicit) return explicit;
  // Auto-derive Socket.IO origin from VITE_API_URL so users don't forget to set both
  if (CONFIGURED_API_URL) return CONFIGURED_API_URL.replace(/\/api$/, "");
  return "";
})();

const api = axios.create({
  baseURL: CONFIGURED_API_URL || "http://localhost:5000/api",
  timeout: 12000, // Generous timeout for Render free-tier cold starts
});

export default api;
