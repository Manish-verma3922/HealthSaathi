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
