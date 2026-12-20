import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "";

const api = axios.create({
  baseURL: baseURL || "http://localhost:5000/api",
  timeout: 4000,
});

export default api;
