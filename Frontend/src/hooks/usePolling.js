import { useCallback, useEffect, useRef, useState } from "react";

// Calls `load(signal)` now and every `intervalMs` while the tab is visible.
// Returns the latest data, the latest error message and a manual refresh.
export const usePolling = (load, intervalMs, enabled = true) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const loadRef = useRef(load);
  const controllerRef = useRef(null);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  const refresh = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const result = await loadRef.current(controller.signal);
      if (!controller.signal.aborted) {
        setData(result);
        setError("");
      }
    } catch (requestError) {
      if (requestError.name !== "AbortError") setError(requestError.message);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "hidden") refresh();
    }, intervalMs);
    return () => {
      window.clearInterval(timer);
      controllerRef.current?.abort();
    };
  }, [enabled, intervalMs, refresh]);

  return { data, error, refresh };
};
