import { useCallback } from "react";
import { api } from "../../api/client";
import { usePolling } from "../../hooks/usePolling";

// Loads an admin endpoint and refreshes it every minute (or on demand).
export const useAdminData = (path, token) => {
  const load = useCallback((signal) => api.get(path, { token, signal }), [path, token]);
  return usePolling(load, 60_000);
};

export const formatDate = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";

// "271001, gonda , uttar pradesh" + "Gonda" + "271001" → "271001, gonda, uttar pradesh"
// (no repeated city or pincode, which confuses the map search).
export const cleanAddressQuery = (...parts) => {
  const seen = new Set();
  return parts
    .flatMap((part) => String(part ?? "").split(","))
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter((part) => {
      const key = part.toLowerCase();
      if (!part || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join(", ");
};
