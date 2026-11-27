import { useEffect, useState } from "react";
import { Building2, Video, X } from "lucide-react";
import { Link } from "react-router-dom";
import SlotPicker from "../SlotPicker";
import PersonSelect from "../family/PersonSelect";
import { useAuth } from "../../context/useAuth";
import { api } from "../../api/client";
import { payForAppointment } from "../../utils/razorpayCheckout";

const StepLabel = ({ number, children }) => (
  <span className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] text-white">{number}</span>
    {children}
  </span>
);

/**
 * The "Request an appointment" dialog. `onBooked(message)` runs once the request
 * exists (paid or not); Esc or the close button calls `onClose`.
 */
const BookingDialog = ({ doctor, members = [], memberId, setMemberId, onClose, onBooked }) => {
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const [scheduledAt, setScheduledAt] = useState("");
  const [consultationMode, setConsultationMode] = useState("in_person");
  const [patientNote, setPatientNote] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isOnlinePaymentAvailable, setIsOnlinePaymentAvailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api.get("/payments/config", { signal: controller.signal })
      .then(({ methods }) => setIsOnlinePaymentAvailable(Boolean(methods?.online)))
      .catch(() => setIsOnlinePaymentAvailable(false));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const fee = doctor.consultationFee;
  const paysNow = consultationMode === "online" && isOnlinePaymentAvailable && fee > 0;
  const bookingFor = members.find((member) => member._id === memberId);

  const submit = async (event) => {
    event.preventDefault();
    if (!isPatient) return;
    setIsSubmitting(true);
    setError("");
    try {
      const { appointment, checkout } = await api.post("/appointments", {
        doctorId: doctor.id,
        scheduledAt,
        consultationMode,
        patientNote: patientNote.trim(),
        ...(memberId && { memberId }),
      }, { token });
      const when = new Date(appointment.scheduledAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
      const doctorName = `${doctor.name}${bookingFor ? ` for ${bookingFor.fullName}` : ""}`;
      if (checkout) {
        try {
          await payForAppointment({ appointmentId: appointment._id, checkout, token });
          onBooked(`Payment of ₹${appointment.fee} received. Your request for ${when} has been sent to ${doctorName}. Full refund if the doctor declines.`);
        } catch (paymentError) {
          onBooked(paymentError.message);
        }
      } else {
        onBooked(`Appointment requested with ${doctorName} for ${when}. You will see it confirmed once the doctor accepts.`);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm animate-fade-in sm:items-center" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-label="Request an appointment"
        className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl animate-fade-up [animation-duration:0.4s]"
      >
        <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 px-6 py-5 text-white">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10" aria-hidden="true" />
          <div className="relative flex items-center gap-4">
            {doctor.profileImage && <img src={doctor.profileImage} alt="" className="h-14 w-14 rounded-2xl border-2 border-white/60 object-cover" />}
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-extrabold">Request an appointment</h2>
              <p className="mt-0.5 truncate text-sm text-white/85">{doctor.name} · {doctor.specialization}</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close booking" className="rounded-full bg-white/15 p-2 transition hover:bg-white/25"><X size={18} /></button>
          </div>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-6">
          {token && !isPatient && (
            <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Appointment requests require a patient account.</p>
          )}
          {!token && (
            <p className="mb-4 rounded-xl bg-indigo-50 p-3 text-sm text-slate-700">
              <Link to="/login" className="font-bold text-indigo-700 underline">Sign in</Link>
              {" "}with a patient account to request a time.
            </p>
          )}
          {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {isPatient && setMemberId && (
            <div className="mb-5">
              <PersonSelect id="booking-person" members={members} value={memberId} onChange={setMemberId} />
            </div>
          )}

          <StepLabel number="1">Choose a time</StepLabel>
          <SlotPicker doctorId={doctor.id} value={scheduledAt} onChange={setScheduledAt} />

          <fieldset className="mt-6">
            <legend><StepLabel number="2">Consultation</StepLabel></legend>
            <div className="grid grid-cols-2 gap-3">
              {[["in_person", "At clinic", Building2], ["online", "Online call", Video]].map(([mode, label, Icon]) => (
                <label key={mode} className={`flex cursor-pointer items-center gap-2 rounded-2xl border-2 px-4 py-3 text-sm font-semibold transition ${consultationMode === mode ? "border-indigo-500 bg-indigo-50 text-indigo-800 shadow-md shadow-indigo-600/10" : "border-slate-200 text-slate-600 hover:border-indigo-200"}`}>
                  <input type="radio" name="consultation-mode" value={mode} checked={consultationMode === mode} onChange={() => setConsultationMode(mode)} className="sr-only" />
                  <Icon size={18} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="mt-6 block">
            <StepLabel number="3">Reason for visit (optional)</StepLabel>
            <textarea
              rows={2}
              maxLength={1000}
              value={patientNote}
              onChange={(event) => setPatientNote(event.target.value)}
              placeholder="e.g. fever for 3 days"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm"
            />
          </label>

          <div className={`mt-5 rounded-2xl p-4 text-sm ${paysNow ? "bg-gradient-to-r from-indigo-50 to-cyan-50 text-indigo-950 ring-1 ring-indigo-100" : "bg-slate-50 text-slate-700 ring-1 ring-slate-200"}`}>
            <p className="flex items-center justify-between font-bold">
              <span>Consultation fee</span>
              <span className="text-lg">₹{fee}</span>
            </p>
            <p className="mt-1 text-xs leading-5">
              {paysNow
                ? "Pay online now to send your request. Full refund if the doctor declines or you cancel."
                : consultationMode === "online"
                  ? "Pay the doctor directly for this consultation."
                  : "Pay at the clinic during your visit."}
            </p>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">The doctor confirms or declines your request. You can follow it in My Appointments.</p>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700">Cancel</button>
          <button
            type="submit"
            disabled={!isPatient || !scheduledAt || isSubmitting}
            className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white shadow-lg disabled:opacity-50"
          >
            {isSubmitting ? "Submitting..." : paysNow ? `Pay ₹${fee} & request` : "Submit request"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BookingDialog;
