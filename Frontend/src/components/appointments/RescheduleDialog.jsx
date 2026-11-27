import { useEffect, useState } from "react";
import { CalendarClock, X } from "lucide-react";
import SlotPicker from "../SlotPicker";
import { api } from "../../api/client";

const formatWhen = (value) =>
  new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

// Pick a new free slot with the same doctor. The doctor confirms the new time again.
const RescheduleDialog = ({ appointment, token, onClose, onMoved }) => {
  const [scheduledAt, setScheduledAt] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api.patch(`/appointments/${appointment._id}/reschedule`, { scheduledAt }, { token });
      onMoved(result);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm animate-fade-in sm:items-center" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-label="Reschedule appointment"
        className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl animate-fade-up [animation-duration:0.4s]"
      >
        <div className="flex items-center gap-3 bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 px-6 py-5 text-white">
          <CalendarClock size={24} />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold">Reschedule appointment</h2>
            <p className="truncate text-sm text-white/85">{appointment.doctor?.name} · now {formatWhen(appointment.scheduledAt)}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full bg-white/15 p-2 hover:bg-white/25"><X size={18} /></button>
        </div>
        <div className="max-h-[65vh] overflow-y-auto p-6">
          {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <SlotPicker doctorId={appointment.doctor._id} value={scheduledAt} onChange={setScheduledAt} />
          <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
            The doctor confirms the new time again. You can move an appointment up to 2 times, until 1 hour before the visit. Any online payment stays with this booking.
          </p>
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold">Cancel</button>
          <button type="submit" disabled={!scheduledAt || busy} className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {busy ? "Moving..." : "Move to this time"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default RescheduleDialog;
