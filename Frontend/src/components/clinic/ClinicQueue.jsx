import { useCallback, useState } from "react";
import { ChevronLeft, ChevronRight, Ticket } from "lucide-react";
import { api } from "../../api/client";
import { usePolling } from "../../hooks/usePolling";

// Doctor: today's clinic tokens with a big "now serving" number and next / previous buttons.
export const DoctorQueueCard = ({ token }) => {
  const load = useCallback((signal) => api.get("/doctor/queue", { token, signal }), [token]);
  const { data, refresh } = usePolling(load, 30_000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const tokens = data?.tokens ?? [];
  if (!tokens.length) return null;

  const move = async (action) => {
    setBusy(true);
    setError("");
    try {
      await api.patch("/doctor/queue", { action }, { token });
      refresh();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  const current = data.current;
  const serving = tokens.find((item) => item.token === current);

  return (
    <section className="mt-6 rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-6 shadow-sm" aria-labelledby="queue-heading">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="queue-heading" className="flex items-center gap-2 text-lg font-bold text-slate-950"><Ticket className="text-indigo-600" size={20} /> Clinic tokens today</h2>
          <p className="text-sm text-slate-600">{tokens.length} in-person visits. Patients see the number live on their phone.</p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" aria-label="Previous token" disabled={busy || current === 0} onClick={() => move("previous")} className="rounded-xl border border-slate-200 bg-white p-2.5 disabled:opacity-40"><ChevronLeft size={20} /></button>
          <div className="min-w-28 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Now serving</p>
            <p className="text-4xl font-extrabold text-slate-950" aria-live="polite">{current || "—"}</p>
            {serving && <p className="truncate text-xs text-slate-600">{serving.patientName}</p>}
          </div>
          <button type="button" disabled={busy || current >= tokens.length} onClick={() => move("next")} className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2.5 font-bold text-white disabled:opacity-40">Call next <ChevronRight size={18} /></button>
        </div>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <ol className="mt-4 flex flex-wrap gap-2">
        {tokens.map((item) => (
          <li key={item.appointmentId} className={`rounded-xl px-3 py-1.5 text-sm ${item.token === current ? "bg-indigo-600 font-bold text-white" : item.token < current ? "bg-slate-100 text-slate-400 line-through" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>
            #{item.token} {item.patientName.split(" ")[0]} · {new Date(item.scheduledAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
          </li>
        ))}
      </ol>
    </section>
  );
};

const QUEUE_EVENTS = { events: ["notification:new", "queue:update"] };

// Patient: "Your token 5 · Now serving 3 · 1 ahead of you" for a confirmed clinic visit today.
export const PatientTokenBadge = ({ appointment, token }) => {
  const load = useCallback((signal) => api.get(`/appointments/${appointment._id}/queue`, { token, signal }), [appointment._id, token]);
  const { data } = usePolling(load, 30_000, true, QUEUE_EVENTS);
  const queue = data?.queue;
  if (!queue?.isToday) return null;
  return (
    <p className={`mt-2 inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2 text-sm ${queue.isYourTurn ? "bg-emerald-600 text-white" : "bg-indigo-50 text-indigo-900"}`}>
      <span className="font-bold"><Ticket size={15} className="mr-1 inline" />Your token {queue.token}</span>
      <span>Now serving {queue.current || "—"}</span>
      <span className="font-semibold">{queue.isYourTurn ? "It's your turn — go in now" : queue.token < queue.current ? "Your turn has passed — tell the reception" : `${queue.ahead} ahead of you`}</span>
    </p>
  );
};
