import Constants from "expo-constants";
import { Platform } from "react-native";
import { API_BASE_URL } from "@/config";

// Sends crashes to the API so they show up in the admin panel's error list
// (website → Admin → Errors). Each distinct error is sent once per app run, at most 10.
const sent = new Set();
const MAX_REPORTS = 10;
const appVersion = `${Constants.expoConfig?.version ?? "?"} ${Platform.OS}`;

export const reportError = (error, where = "") => {
  try {
    if (process.env.NODE_ENV === "test") return;
    const message = String(error?.message || error || "Unknown error").slice(0, 500);
    const key = `${message}|${where}`;
    if (sent.has(key) || sent.size >= MAX_REPORTS) return;
    sent.add(key);
    fetch(`${API_BASE_URL}/client-errors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "mobile",
        message,
        stack: String(error?.stack || "").slice(0, 4000),
        where: String(where).slice(0, 300),
        appVersion,
      }),
    }).catch(() => {});
  } catch {
    // Reporting must never crash the app.
  }
};

// Errors outside rendering (button handlers, timers). The previous handler still
// runs, so the developer red screen keeps working while developing.
let watching = false;
export const watchGlobalErrors = () => {
  const errorUtils = globalThis.ErrorUtils;
  if (watching || !errorUtils?.getGlobalHandler) return;
  watching = true;
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    reportError(error, isFatal ? "fatal" : "global");
    previous?.(error, isFatal);
  });
};
