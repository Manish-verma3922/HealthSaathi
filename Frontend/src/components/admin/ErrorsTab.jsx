import { useState } from "react";
import { api } from "../../api/client";
import { formatDate, useAdminData } from "./adminData";
import { EmptyState, Notice, StatusFilter } from "./shared";
import LoadingSkeleton from "../ui/LoadingSkeleton.jsx";

const SOURCES = { server: "Server", web: "Website", mobile: "Mobile app" };

const ErrorItem = ({ item, token, onChanged }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const resolve = async () => {
    setBusy(true);
    setError("");
    try {
      await api.patch(`/admin/errors/${item._id}/resolve`, undefined, { token });
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
      setBusy(false);
    }
  };

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">{SOURCES[item.source]}</span>
        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-800 ring-1 ring-red-200">{item.count}×</span>
        {item.where && <span className="font-mono text-xs text-slate-500">{item.where}</span>}
        <span className="ml-auto text-xs text-slate-400">Last: {formatDate(item.lastSeenAt)}</span>
      </div>
      <p className="mt-3 break-words font-semibold text-slate-900">{item.message}</p>
      <p className="mt-1 text-xs text-slate-500">
        First seen {formatDate(item.firstSeenAt)}
        {item.lastUser && ` · last user: ${item.lastUser.fullName} (${item.lastUser.role})`}
        {item.appVersion && ` · app ${item.appVersion}`}
      </p>
      {item.stack && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold text-indigo-700">Technical details</summary>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950 p-3 text-xs text-slate-100">{item.stack}</pre>
        </details>
      )}
      <Notice error={error} />
      {!item.resolved && (
        <button type="button" disabled={busy} onClick={resolve} className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50">
          Mark fixed
        </button>
      )}
    </li>
  );
};

// Crashes and server failures, grouped so each problem appears once with a count.
const ErrorsTab = ({ token }) => {
  const [view, setView] = useState("open");
  const [source, setSource] = useState("");
  const query = `?resolved=${view === "fixed"}${source ? `&source=${source}` : ""}`;
  const { data, error, refresh } = useAdminData(`/admin/errors${query}`, token);

  return (
    <div>
      <h2 className="text-xl font-bold text-slate-950">Errors</h2>
      <p className="mt-1 text-sm text-slate-600">
        Problems from the server, the website and the mobile app. A fixed error reopens if it happens again.
      </p>
      <div className="mt-4 flex flex-wrap gap-4">
        <StatusFilter value={view} onChange={setView} options={[["open", "Open"], ["fixed", "Fixed"]]} />
        <StatusFilter value={source} onChange={setSource} options={[["", "All"], ["server", "Server"], ["web", "Website"], ["mobile", "Mobile app"]]} />
      </div>
      <Notice error={error} />
      {!data ? (
        <LoadingSkeleton label="Loading errors…" />
      ) : data.errors.length === 0 ? (
        <EmptyState>{view === "open" ? "No open errors. Everything is running smoothly." : "No fixed errors yet."}</EmptyState>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.errors.map((item) => <ErrorItem key={item._id} item={item} token={token} onChanged={refresh} />)}
        </ul>
      )}
    </div>
  );
};

export default ErrorsTab;
