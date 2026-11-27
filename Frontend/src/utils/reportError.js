import { API_BASE_URL } from "../api/client.js";

// Sends crashes to the API so they show up in the admin panel's error list.
// Each distinct error is sent once per page load, at most 10 in total.
const sent = new Set();
const MAX_REPORTS = 10;

export const reportError = (error, where = "") => {
  try {
    if (import.meta.env.MODE === "test") return;
    const message = String(error?.message || error || "Unknown error").slice(0, 500);
    const key = `${message}|${where}`;
    if (sent.has(key) || sent.size >= MAX_REPORTS) return;
    sent.add(key);
    fetch(`${API_BASE_URL}/client-errors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        source: "web",
        message,
        stack: String(error?.stack || "").slice(0, 4000),
        where: (where || window.location.pathname).slice(0, 300),
      }),
    }).catch(() => {});
  } catch {
    // Reporting must never break the page.
  }
};

// Errors outside React rendering: event handlers, timers, failed promises.
export const watchGlobalErrors = () => {
  window.addEventListener("error", (event) => reportError(event.error || event.message, window.location.pathname));
  window.addEventListener("unhandledrejection", (event) => reportError(event.reason, window.location.pathname));
};
