import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { enablePush, hasPushSubscription, refreshPushSubscription } from "../utils/webPush";

const timeAgo = (value) => {
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const browserAlertsSupported = () => typeof window !== "undefined" && "Notification" in window;

const NotificationBell = () => {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [permission, setPermission] = useState(() => (browserAlertsSupported() ? window.Notification.permission : "denied"));
  const seenIds = useRef(null);
  // With push on, the service worker shows alerts, so the tab does not repeat them.
  const [hasPush, setHasPush] = useState(false);

  useEffect(() => {
    if (!token) return;
    hasPushSubscription().then(setHasPush).catch(() => {});
    refreshPushSubscription(token);
  }, [token]);
  const panelRef = useRef(null);

  const load = useCallback((signal) => api.get("/notifications", { token, signal }), [token]);
  const { data, refresh } = usePolling(load, 30_000, Boolean(token));
  // Treat anything unexpected from the API as "no notifications" rather than crashing the navbar.
  const notifications = useMemo(() => (Array.isArray(data?.notifications) ? data.notifications : []), [data]);
  const unreadCount = Number.isFinite(data?.unreadCount) ? data.unreadCount : 0;

  // Pop a browser alert for notifications that arrive while the tab is in the background.
  useEffect(() => {
    if (!data) return;
    const ids = new Set(notifications.map((item) => item._id));
    if (seenIds.current && document.hidden && permission === "granted" && !hasPush) {
      notifications
        .filter((item) => !item.readAt && !seenIds.current.has(item._id))
        .slice(0, 3)
        .forEach((item) => new window.Notification(item.title, { body: item.body, tag: item._id }));
    }
    seenIds.current = ids;
  }, [data, notifications, permission, hasPush]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const close = (event) => {
      if (!panelRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [isOpen]);

  const openNotification = async (item) => {
    setIsOpen(false);
    if (!item.readAt) {
      await api.patch(`/notifications/${item._id}/read`, undefined, { token }).catch(() => {});
      refresh();
    }
    if (item.link) navigate(item.link);
  };

  const markAllRead = async () => {
    await api.patch("/notifications/read-all", undefined, { token }).catch(() => {});
    refresh();
  };

  // Push alerts (they arrive even when the site is closed) when the server supports them,
  // otherwise alerts from this tab while it is open in the background.
  const enableBrowserAlerts = async () => {
    const pushOn = await enablePush(token).catch(() => false);
    setHasPush(pushOn);
    setPermission(pushOn ? "granted" : await window.Notification.requestPermission());
  };

  if (!token) return null;

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={isOpen}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-all duration-200 hover:bg-slate-100 hover:text-blue-600"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="font-semibold text-slate-900">Notifications</p>
            {unreadCount > 0 && (
              <button type="button" onClick={markAllRead} className="text-xs font-semibold text-blue-700 hover:text-blue-900">
                Mark all read
              </button>
            )}
          </div>
          {browserAlertsSupported() && permission === "default" && (
            <button type="button" onClick={enableBrowserAlerts} className="w-full bg-blue-50 px-4 py-2 text-left text-xs font-semibold text-blue-800 hover:bg-blue-100">
              Turn on browser alerts for new orders and updates
            </button>
          )}
          {notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">You are all caught up.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {notifications.map((item) => (
                <li key={item._id}>
                  <button
                    type="button"
                    onClick={() => openNotification(item)}
                    className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50 ${item.readAt ? "" : "bg-blue-50/50"}`}
                  >
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.readAt ? "bg-transparent" : "bg-blue-600"}`} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-900">{item.title}</span>
                      {item.body && <span className="mt-0.5 block text-xs leading-5 text-slate-600">{item.body}</span>}
                      <span className="mt-1 block text-[11px] text-slate-400">{timeAgo(item.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
