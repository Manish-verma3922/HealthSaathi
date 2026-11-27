import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Zap, X } from "lucide-react";
import { api } from "../../api/client";
import { useRingTone } from "../consultation/useRingTone";

const CHECK_IN_MS = 10_000;

const secondsLeft = (until, now) => Math.max(0, Math.round((new Date(until).getTime() - now) / 1000));
const formatLeft = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// "Consult now" for doctors: an online switch, plus incoming instant requests that ring.
// While online, this checks in every 10 s (even in a background tab) so patients see the doctor as available.
const InstantConsultPanel = ({ token, isListed, initiallyOnline, onChanged }) => {
  const navigate = useNavigate();
  const [online, setOnline] = useState(Boolean(initiallyOnline));
  const [requests, setRequests] = useState([]);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const checkIn = useCallback(async () => {
    const { appointments } = await api.get("/doctor/appointments?status=requested", { token });
    setRequests(appointments.filter((item) => item.isInstant && new Date(item.requestExpiresAt).getTime() > Date.now()));
  }, [token]);

  useEffect(() => {
    if (!online) return undefined;
    const tick = () => checkIn().catch(() => {});
    tick();
    const timer = setInterval(tick, CHECK_IN_MS);
    return () => clearInterval(timer);
  }, [online, checkIn]);

  // Countdown for the requests on screen.
  useEffect(() => {
    if (!requests.length) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [requests.length]);

  const waiting = requests.filter((item) => secondsLeft(item.requestExpiresAt, now) > 0);
  useRingTone(online && waiting.length > 0);

  const toggle = async () => {
    setError("");
    try {
      const result = await api.patch("/doctor/instant", { isAvailable: !online }, { token });
      setOnline(result.instantAvailable);
      if (!result.instantAvailable) setRequests([]);
    } catch (toggleError) {
      setError(toggleError.message);
    }
  };

  const accept = async (appointment) => {
    setBusyId(appointment._id);
    setError("");
    try {
      await api.patch(`/doctor/appointments/${appointment._id}/confirm`, undefined, { token });
      navigate(`/consultation/${appointment._id}`);
    } catch (acceptError) {
      setError(acceptError.message);
      checkIn().catch(() => {});
    } finally {
      setBusyId("");
    }
  };

  const decline = async (appointment) => {
    setBusyId(appointment._id);
    try {
      await api.patch(`/doctor/appointments/${appointment._id}/reject`, { reason: "The doctor is busy right now. Please try another doctor." }, { token });
      setRequests((current) => current.filter((item) => item._id !== appointment._id));
      onChanged?.();
    } catch (declineError) {
      setError(declineError.message);
    } finally {
      setBusyId("");
    }
  };

  return (
    <section className={`mt-6 rounded-2xl border p-5 shadow-sm ${online ? "border-green-200 bg-green-50" : "border-slate-200 bg-white"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-bold text-slate-950">
            <Zap size={18} className={online ? "text-green-600" : "text-slate-400"} /> Instant consultation
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {online
              ? "You are online. Patients can request a consultation right now. Keep this page open."
              : "Go online to let patients consult you right away, without booking a slot."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={online}
          aria-label="Available for instant consultation"
          disabled={!isListed}
          onClick={toggle}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white shadow disabled:opacity-50 ${online ? "bg-green-600 hover:bg-green-700" : "bg-slate-500 hover:bg-slate-600"}`}
        >
          <span className={`h-2.5 w-2.5 rounded-full ${online ? "animate-pulse bg-white" : "bg-slate-300"}`} />
          {online ? "Online" : "Offline"}
        </button>
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}

      {online && waiting.length > 0 && (
        <ul className="mt-4 space-y-3">
          {waiting.map((appointment) => (
            <li key={appointment._id} className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-green-400 bg-white p-4 shadow-md">
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-green-500" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold text-slate-950">{appointment.patient?.fullName} wants to consult now</p>
                {appointment.patientNote && <p className="mt-0.5 text-sm text-slate-600">“{appointment.patientNote}”</p>}
                <p className="mt-0.5 text-xs font-semibold text-amber-700">Reply within {formatLeft(secondsLeft(appointment.requestExpiresAt, now))}</p>
              </div>
              <button type="button" disabled={busyId === appointment._id} onClick={() => decline(appointment)} className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
                <X size={16} /> Decline
              </button>
              <button type="button" disabled={busyId === appointment._id} onClick={() => accept(appointment)} className="inline-flex items-center gap-1 rounded-xl bg-green-600 px-4 py-2 text-sm font-bold text-white hover:bg-green-700 disabled:opacity-60">
                <Check size={16} /> Accept & join
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default InstantConsultPanel;
