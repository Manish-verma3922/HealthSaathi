import { useCallback, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import PageHeader from "../components/PageHeader";
import SignInRequired from "../components/account/SignInRequired";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { api } from "../api/client";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const formatWhen = (value) =>
  new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// The colour dot for each kind of notification.
const toneFor = (type = "") => {
  if (type.startsWith("order") || type.startsWith("delivery")) return "bg-emerald-500";
  if (type.startsWith("appointment") || type.startsWith("consultation")) return "bg-indigo-500";
  if (type.startsWith("payout") || type.startsWith("contact")) return "bg-amber-500";
  return "bg-slate-400";
};

const Notifications = () => {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const load = useCallback(
    (signal) => api.get(`/notifications?limit=200${unreadOnly ? "&unread=1" : ""}`, { token, signal }),
    [token, unreadOnly],
  );
  const { data, error, refresh } = usePolling(load, 60_000, Boolean(token));
  const notifications = Array.isArray(data?.notifications) ? data.notifications : [];

  const open = async (item) => {
    if (!item.readAt) await api.patch(`/notifications/${item._id}/read`, undefined, { token }).catch(() => {});
    if (item.link) navigate(item.link);
    else refresh();
  };
  const markAllRead = async () => {
    await api.patch("/notifications/read-all", undefined, { token }).catch(() => {});
    refresh();
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {!token ? (
          <SignInRequired title="Sign in to see your notifications" message="Order updates, appointment changes and messages from our team appear here." />
        ) : (
          <>
            <PageHeader
              icon={Bell}
              eyebrow="My account"
              title="Notifications"
              subtitle={data ? `${data.unreadCount} unread` : "Your latest updates"}
              actions={data?.unreadCount > 0 && (
                <button type="button" onClick={markAllRead} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg">
                  <CheckCheck size={16} /> Mark all read
                </button>
              )}
            />
            <div role="tablist" className="mt-6 flex gap-2">
              {[[false, "All"], [true, "Unread"]].map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={unreadOnly === value}
                  onClick={() => setUnreadOnly(value)}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold ${unreadOnly === value ? "bg-blue-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            {!data ? (
              <LoadingSkeleton label="Loading notifications…" />
            ) : notifications.length === 0 ? (
              <p className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                {unreadOnly ? "You have read everything." : "No notifications yet."}
              </p>
            ) : (
              <ul className="mt-6 space-y-2">
                {notifications.map((item) => (
                  <li key={item._id}>
                    <button
                      type="button"
                      onClick={() => open(item)}
                      className={`flex w-full gap-4 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${item.readAt ? "border-slate-200 bg-white" : "border-indigo-200 bg-indigo-50/60"}`}
                    >
                      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${item.readAt ? "bg-slate-200" : toneFor(item.type)}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-slate-900">{item.title}</span>
                        {item.body && <span className="mt-0.5 block text-sm leading-6 text-slate-600">{item.body}</span>}
                        <span className="mt-1 block text-xs text-slate-400">{formatWhen(item.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default Notifications;
