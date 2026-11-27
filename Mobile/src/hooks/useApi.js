import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/api/client";
import { useAuth } from "@/context/useAuth";

// Loads `path` (with the session token when there is one) and keeps it fresh.
// Returns { data, error, loading, refreshing, refresh, reload, setData }.
// Pass `null` as the path to skip loading (e.g. while waiting for a parameter).
// When the path changes (e.g. a new search), the previous data stays on screen until
// the new data arrives, so lists don't flash empty.
export const useApi = (path, { auth = true, pollMs = 0 } = {}) => {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const controllerRef = useRef(null);

  // State is only set in the request's callbacks, never synchronously.
  const load = useCallback(() => {
    if (!path) return Promise.resolve();
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    return api.get(path, { token: auth ? token : undefined, signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setError("");
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setRefreshing(false);
      });
  }, [path, token, auth]);

  useEffect(() => {
    load();
    return () => controllerRef.current?.abort();
  }, [load]);

  useEffect(() => {
    if (!pollMs || !path) return undefined;
    const timer = setInterval(load, pollMs);
    return () => clearInterval(timer);
  }, [pollMs, path, load]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    return load();
  }, [load]);

  return {
    data,
    error,
    loading: Boolean(path) && data === null && !error,
    refreshing,
    refresh,
    reload: load,
    setData,
  };
};
