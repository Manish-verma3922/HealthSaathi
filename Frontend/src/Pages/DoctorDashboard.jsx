import { DoctorQueueCard } from "../components/clinic/ClinicQueue";
import { useCallback, useState } from "react";
import { Check, Clock3, MessageCircle, Phone, Video, X } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import StatusBadge from "../components/account/StatusBadge";
import AvailabilityEditor from "../components/doctor/AvailabilityEditor";
import InstantConsultPanel from "../components/doctor/InstantConsultPanel";
import PrescriptionForm from "../components/doctor/PrescriptionForm";
import PrescriptionCard from "../components/prescription/PrescriptionCard";
import { useAuth } from "../context/useAuth";
import { usePolling } from "../hooks/usePolling";
import { api } from "../api/client";
import PageHeader, { HeaderButton } from "../components/PageHeader";
import { Stethoscope as HeaderIcon } from "lucide-react";
import { promptDialog } from "../components/ui/dialog.js";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const formatWhen = (value) =>
  new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const isPast = (appointment) => new Date(appointment.scheduledAt).getTime() <= Date.now();
// A consultation that has started (someone joined the room) can be completed before its slot time.
const canComplete = (appointment) => appointment.status === "confirmed" && (isPast(appointment) || Boolean(appointment.consultationStartedAt));

const tabs = [
  { id: "requests", label: "Requests", test: (item) => item.status === "requested" },
  { id: "upcoming", label: "Upcoming", test: (item) => item.status === "confirmed" && !canComplete(item) },
  { id: "complete", label: "To complete", test: canComplete },
  { id: "history", label: "History", test: (item) => ["completed", "rejected", "cancelled"].includes(item.status) },
  { id: "hours", label: "Consulting hours" },
];

const paymentNote = (appointment) => {
  if (appointment.paymentMethod !== "online") return appointment.fee ? `Fee ₹${appointment.fee} · collect directly` : "";
  return {
    paid: `Paid online · ₹${appointment.fee}`,
    refund_pending: `Refunded to patient · ₹${appointment.fee}`,
    refunded: `Refunded to patient · ₹${appointment.fee}`,
    refund_failed: `Refund in progress · ₹${appointment.fee}`,
  }[appointment.paymentStatus] ?? "";
};

const AppointmentCard = ({ appointment, token, onChanged }) => {
  const [isCompleting, setIsCompleting] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const act = async (action, body) => {
    setBusy(true);
    setError("");
    try {
      await api.patch(`/doctor/appointments/${appointment._id}/${action}`, body, { token });
      if (action === "complete") setIsCompleting(false);
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const askReason = async (action, prompt, fallback) => {
    const reason = await promptDialog({ message: prompt, defaultValue: fallback });
    if (reason !== null) act(action, { reason });
  };

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-bold text-slate-950">{appointment.patientName || appointment.patient?.fullName}</p>
          {appointment.member && appointment.patient?.fullName && (
            <p className="text-xs text-slate-500">Booked by {appointment.patient.fullName}</p>
          )}
          {appointment.patientHealth && (
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
              {[appointment.patientHealth.age !== null && `${appointment.patientHealth.age} yrs`, appointment.patientHealth.bloodGroup]
                .filter(Boolean)
                .map((item) => <span key={item} className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{item}</span>)}
              {appointment.patientHealth.allergies.length > 0 && (
                <span className="rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-800 ring-1 ring-red-200">
                  Allergic to {appointment.patientHealth.allergies.join(", ")}
                </span>
              )}
              {appointment.patientHealth.chronicConditions.map((item) => (
                <span key={item} className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">{item}</span>
              ))}
            </p>
          )}
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
            <span className="flex items-center gap-1"><Clock3 size={14} /> {formatWhen(appointment.scheduledAt)}</span>
            <span className="flex items-center gap-1">
              {appointment.consultationMode === "online" ? <><Video size={14} /> Online</> : "At clinic"}
            </span>
            <a href={`tel:${appointment.patient?.mobile}`} className="flex items-center gap-1 text-blue-700"><Phone size={14} /> {appointment.patient?.mobile}</a>
          </p>
          {paymentNote(appointment) && <p className="mt-1 text-xs font-semibold text-slate-500">{paymentNote(appointment)}</p>}
          {appointment.patientNote && <p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm text-slate-700">“{appointment.patientNote}”</p>}
          {appointment.statusReason && <p className="mt-2 text-sm text-red-700">Reason: {appointment.statusReason}</p>}
          {appointment.doctorNote && !appointment.ePrescription?.issuedAt && <p className="mt-2 text-sm text-slate-700">Advice: {appointment.doctorNote}</p>}
        </div>
        <StatusBadge status={appointment.status} kind="appointment" />
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}

      <div className="mt-4 flex flex-wrap gap-2">
        {appointment.status === "requested" && (
          <>
            <button type="button" disabled={busy} onClick={() => act("confirm")} className="inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60">
              <Check size={16} /> Confirm
            </button>
            <button type="button" disabled={busy} onClick={() => askReason("reject", "Reason for declining (shown to the patient):", "I am not available at this time.")} className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
              <X size={16} /> Decline
            </button>
          </>
        )}
        {appointment.status === "confirmed" && (
          <Link to={`/consultation/${appointment._id}`} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
            <MessageCircle size={16} /> Join now · chat & call
          </Link>
        )}
        {appointment.status === "completed" && (
          <Link to={`/consultation/${appointment._id}`} className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">
            <MessageCircle size={16} /> Open chat
          </Link>
        )}
        {appointment.status === "confirmed" && !isPast(appointment) && (
          <button type="button" disabled={busy} onClick={() => askReason("cancel", "Why are you cancelling? The patient will see this.", "")} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
            Cancel appointment
          </button>
        )}
        {canComplete(appointment) && !isCompleting && (
          <button type="button" onClick={() => setIsCompleting(true)} className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
            Write prescription & complete
          </button>
        )}
      </div>
      {isCompleting && (
        <PrescriptionForm busy={busy} onSubmit={(body) => act("complete", body)} onCancel={() => setIsCompleting(false)} />
      )}
      {appointment.ePrescription?.issuedAt && <PrescriptionCard appointment={appointment} token={token} />}
    </li>
  );
};

const DoctorDashboard = () => {
  const { token, user } = useAuth();
  const isDoctor = Boolean(token && user?.role === "doctor");
  const [tab, setTab] = useState("requests");
  const load = useCallback((signal) => api.get("/doctor/appointments", { token, signal }), [token]);
  const { data, error, refresh } = usePolling(load, 30_000, isDoctor);
  const loadStatus = useCallback((signal) => api.get("/doctor/availability", { token, signal }), [token]);
  const status = usePolling(loadStatus, 300_000, isDoctor);
  const appointments = data?.appointments ?? [];
  const current = tabs.find((item) => item.id === tab);
  const matching = current.test ? appointments.filter(current.test) : [];
  // History reads newest first; everything else in time order.
  const shown = current.id === "history" ? [...matching].reverse() : matching;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        {!isDoctor ? (
          <SignInRequired title="Sign in with a doctor account" message="The doctor dashboard is available to doctor accounts." />
        ) : (
          <>
            <PageHeader
              icon={HeaderIcon}
              eyebrow="Doctor dashboard"
              title="Appointments"
              subtitle="Requests, today's consultations and prescriptions — all in one place."
              actions={<HeaderButton as={Link} to="/earnings">View earnings</HeaderButton>}
            />
            {status.data && !status.data.isListed && (
              <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Your profile is waiting for verification by Health Saathi. Patients will see you and can book once it is approved.
                You can set your consulting hours now. Upload your medical council registration certificate from your{" "}
                <Link to="/profile" className="font-semibold underline">Profile</Link> page.
              </p>
            )}
            <DoctorQueueCard token={token} />
            {status.data?.isListed && !status.data.availability?.weekly?.length && (
              <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Patients cannot book you yet. Add your consulting hours to open online booking.
              </p>
            )}

            {status.data && (
              <InstantConsultPanel
                token={token}
                isListed={status.data.isListed}
                initiallyOnline={status.data.instantAvailable}
                onChanged={refresh}
              />
            )}

            <div role="tablist" className="mt-6 flex gap-2 overflow-x-auto pb-2">
              {tabs.map((item) => {
                const count = item.test ? appointments.filter(item.test).length : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.id}
                    onClick={() => setTab(item.id)}
                    className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold ${tab === item.id ? "bg-blue-700 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}
                  >
                    {item.label}{count !== null && item.id !== "history" ? ` (${count})` : ""}
                  </button>
                );
              })}
            </div>

            {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

            <div className="mt-6">
              {tab === "hours" ? (
                <AvailabilityEditor token={token} />
              ) : !data && error ? null : !data ? (
                <LoadingSkeleton label="Loading appointments..." />
              ) : shown.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">Nothing here right now.</p>
              ) : (
                <ul className="space-y-3">
                  {shown.map((appointment) => (
                    <AppointmentCard key={appointment._id} appointment={appointment} token={token} onChanged={refresh} />
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default DoctorDashboard;
