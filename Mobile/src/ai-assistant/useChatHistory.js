import { useCallback, useEffect, useState } from "react";
import { aiApi, readGuestSessions, writeGuestSessions } from "./api";

// Past conversations. Signed-in users: stored on the server. Visitors: remembered on this phone.
export const useChatHistory = (token) => {
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = token
      ? aiApi.listSessions(token).then((result) => (result.sessions ?? []).map((s) => ({ id: s._id, title: s.title, updatedAt: s.updatedAt, lastTriage: s.lastTriage })))
      : readGuestSessions();
    load
      .catch(() => [])
      .then((list) => {
        if (cancelled) return;
        setItems(list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)));
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const update = useCallback((change) => {
    setItems((previous) => {
      const next = change(previous).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      if (!token) writeGuestSessions(next);
      return next;
    });
  }, [token]);

  // Add a conversation, or move it to the top with new details.
  const upsert = useCallback((entry) => update((list) => {
    const existing = list.find((item) => item.id === entry.id);
    const merged = { ...existing, ...entry, updatedAt: entry.updatedAt || new Date().toISOString() };
    return [merged, ...list.filter((item) => item.id !== entry.id)];
  }), [update]);

  const remove = useCallback((id) => update((list) => list.filter((item) => item.id !== id)), [update]);

  const guestTokenFor = useCallback((id) => items.find((item) => item.id === id)?.guestToken || null, [items]);

  return { items, loaded, upsert, remove, guestTokenFor };
};

// "Today", "Yesterday", "Previous 7 days", "Previous 30 days", "Older".
export const groupByDate = (items, now = new Date()) => {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = 24 * 3600 * 1000;
  const groups = [["Today", []], ["Yesterday", []], ["Previous 7 days", []], ["Previous 30 days", []], ["Older", []]];
  for (const item of items) {
    const time = new Date(item.updatedAt).getTime();
    const index = time >= startOfToday ? 0 : time >= startOfToday - day ? 1 : time >= startOfToday - 7 * day ? 2 : time >= startOfToday - 30 * day ? 3 : 4;
    groups[index][1].push(item);
  }
  return groups.filter(([, list]) => list.length);
};
