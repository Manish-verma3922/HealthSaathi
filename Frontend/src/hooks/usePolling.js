import { useCallback, useEffect, useRef, useState } from "react";
import { useRealtimeConnected, useRealtimeEvent } from "../realtime/useRealtime";

// While live updates are connected, polling is only a safety net, so it runs this much slower.
const LIVE_SLOWDOWN = 4;

// Calls `load(signal)` now and every `intervalMs` while the tab is visible.
// `options.events`: live events (e.g. "notification:new") that trigger an immediate refresh.
// Returns the latest data, the latest error message and a manual refresh.
export const usePolling = (load, intervalMs, enabled = true, { events = ["notification:new"] } = {}) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const loadRef = useRef(load);
  const controllerRef = useRef(null);
  const live = useRealtimeConnected();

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

  useRealtimeEvent(enabled ? events : [], () => refresh());

  const effectiveInterval = live ? intervalMs * LIVE_SLOWDOWN : intervalMs;
  // `load` is in the deps so a new filter or search (a new memoised load) fetches at once.
  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "hidden") refresh();
    }, effectiveInterval);
    return () => {
      window.clearInterval(timer);
      controllerRef.current?.abort();
    };
  }, [enabled, effectiveInterval, refresh, load]);

  return { data, error, refresh };
};
