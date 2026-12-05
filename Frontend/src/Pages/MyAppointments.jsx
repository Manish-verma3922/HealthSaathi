import { PatientTokenBadge } from "../components/clinic/ClinicQueue";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CalendarDays, Clock3, CreditCard, MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import StatusBadge from "../components/account/StatusBadge";
import PrescriptionCard from "../components/prescription/PrescriptionCard";
import ReviewForm from "../components/reviews/ReviewForm";
import ReceiptButton from "../components/receipts/ReceiptButton";
import { appointmentHasReceipt } from "../utils/receipts";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";
import { resumeAppointmentPayment } from "../utils/razorpayCheckout";
import PageHeader, { HeaderButton } from "../components/PageHeader";
import { CalendarHeart as HeaderIcon } from "lucide-react";
import RescheduleDialog from "../components/appointments/RescheduleDialog";
import { CalendarClock } from "lucide-react";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const formatDateTime = (value) =>
  new Date(value).toLocaleString("en-IN", { dateStyle: "full", timeStyle: "short" });

// One line about the fee: how it is paid and where the money is now.
const paymentLine = (appointment) => {
  const fee = appointment.fee ?? appointment.doctor?.consultationFee;
  if (fee === undefined) return null;
  if (appointment.paymentMethod !== "online") {
    if (["cancelled", "rejected"].includes(appointment.status)) return { text: `Fee ₹${fee}`, tone: "muted" };
    return {
      text: `Fee ₹${fee} · ${appointment.consultationMode === "online" ? "pay the doctor directly" : "pay at the clinic"}`,
      tone: "muted",
    };
  }
  switch (appointment.paymentStatus) {
    case "paid": return { text: `Paid ₹${fee} online`, tone: "good" };
    case "refund_pending": return { text: `Refund of ₹${fee} started · reaches your account in 5–7 working days`, tone: "info" };
    case "refunded": return { text: `₹${fee} refunded`, tone: "info" };
    case "refund_failed": return { text: `Refund of ₹${fee} is delayed · our team will complete it`, tone: "warn" };
    default:
      return appointment.status === "payment_pending"
        ? { text: `Pay ₹${fee} to send this request to the doctor`, tone: "warn" }
        : { text: `Fee ₹${fee} · not paid`, tone: "muted" };
  }
};

const toneClasses = {
  good: "text-green-800",
  info: "text-blue-800",
  warn: "text-amber-800",
  muted: "text-slate-600",
};

const MyAppointments = () => {
  const { token, user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [rescheduling, setRescheduling] = useState(null);
  // When the page opened; visits less than an hour away can no longer be moved.
  const [openedAt] = useState(() => Date.now());
  const canReschedule = (appointment) =>
    ["requested", "confirmed"].includes(appointment.status)
    && !appointment.isInstant
    && (appointment.rescheduleCount ?? 0) < 2
    && new Date(appointment.scheduledAt).getTime() - openedAt > 60 * 60 * 1000;
  const isPatient = Boolean(token && user?.role === "patient");

  const load = useCallback((signal) => api.get("/appointments", { token, signal })
    .then(({ appointments: results }) => {
      setAppointments(results);
      setError("");
    })
    .catch((requestError) => {
      if (requestError.name !== "AbortError") setError(requestError.message);
    })
    .finally(() => {
      if (!signal?.aborted) setIsLoading(false);
    }), [token]);

  useEffect(() => {
    if (!isPatient) return undefined;
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [isPatient, load]);

  const replace = (updated) =>
    setAppointments((current) => current.map((item) => (item._id === updated._id ? updated : item)));

  const cancelAppointment = async (appointmentId) => {
    setBusyId(appointmentId);
    setError("");
    setNotice("");
    try {
      const { appointment, message } = await api.patch(`/appointments/${appointmentId}/cancel`, undefined, { token });
      replace(appointment);
      if (message) setNotice(message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId("");
    }
  };

  const payNow = async (appointmentId) => {
    setBusyId(appointmentId);
    setError("");
    setNotice("");
    try {
      const { appointment, message } = await resumeAppointmentPayment({ appointmentId, token });
      replace(appointment);
      setNotice(message);
    } catch (requestError) {
      setError(requestError.message);
      // The request may have expired meanwhile; show its latest state.
      await load();
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        {!isPatient ? (
          <SignInRequired
            title="Sign in to see your appointments"
            message="Appointment requests are saved to your patient account. Sign in with a patient account to review them."
          />
        ) : (
          <>
            <PageHeader
              icon={HeaderIcon}
              eyebrow="My account"
              title="My appointments"
              subtitle="Requests show “awaiting confirmation” until the doctor confirms or declines them. Prescriptions appear here once the consultation is complete."
              actions={<HeaderButton as={Link} to="/doctors">Book a doctor</HeaderButton>}
            />

            {error && (
              <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-900">
                {notice}
              </p>
            )}

            {isLoading ? (
              <LoadingSkeleton label="Loading your appointments..." />
            ) : appointments.length === 0 ? (
              <section className="mt-8 rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                  <CalendarDays size={26} />
                </span>
                <h2 className="mt-5 text-xl font-bold text-slate-950">No appointments yet</h2>
                <p className="mt-2 text-sm text-slate-600">Find a doctor and request a consultation time.</p>
                <Link
                  to="/doctors"
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white hover:bg-blue-800"
                >
                  Find a doctor <ArrowRight size={17} />
                </Link>
              </section>
            ) : (
              <ul className="mt-8 space-y-4">
                {appointments.map((appointment) => {
                  const payment = paymentLine(appointment);
                  const isBusy = busyId === appointment._id;
                  return (
                    <li key={appointment._id}>
                      <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div className="flex flex-wrap items-center gap-4">
                          {appointment.doctor?.profileImage && (
                            <img
                              src={appointment.doctor.profileImage}
                              alt=""
                              className="h-16 w-16 rounded-2xl object-cover"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-3">
                              <h2 className="font-bold text-slate-950">
                                {appointment.doctor?.name ?? "Doctor unavailable"}
                              </h2>
                              <StatusBadge status={appointment.status} kind="appointment" />
                            </div>
                            <p className="mt-1 text-sm text-slate-600">{appointment.doctor?.specialization}</p>
                            {appointment.member && appointment.patientName && (
                              <p className="mt-1 text-sm font-semibold text-blue-800">For {appointment.patientName}</p>
                            )}
                            <p className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-800">
                              <Clock3 size={16} className="shrink-0 text-blue-700" />
                              {formatDateTime(appointment.scheduledAt)} ·{" "}
                              {appointment.consultationMode === "online" ? "Online" : "In person"}
                            </p>
                            {appointment.status === "confirmed" && appointment.consultationMode !== "online" && (
                              <PatientTokenBadge appointment={appointment} token={token} />
                            )}
                            {payment && (
                              <p className={`mt-1 flex items-center gap-2 text-sm ${toneClasses[payment.tone]}`}>
                                <CreditCard size={16} className="shrink-0" /> {payment.text}
                              </p>
                            )}
                            {appointment.statusReason && (
                              <p className="mt-2 text-sm text-red-700">Note: {appointment.statusReason}</p>
                            )}
                            {appointment.doctorNote && !appointment.ePrescription?.issuedAt && (
                              <p className="mt-2 rounded-lg bg-green-50 p-3 text-sm text-green-900">
                                <strong>Doctor’s advice:</strong> {appointment.doctorNote}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {appointment.status === "payment_pending" && (
                              <button
                                type="button"
                                onClick={() => payNow(appointment._id)}
                                disabled={isBusy}
                                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-60"
                              >
                                <CreditCard size={16} /> {isBusy ? "Opening payment..." : `Pay ₹${appointment.fee}`}
                              </button>
                            )}
                            {appointment.status === "requested" && appointment.isInstant && (
                              <Link
                                to={`/consultation/${appointment._id}`}
                                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
                              >
                                <MessageCircle size={16} /> Waiting for doctor…
                              </Link>
                            )}
                            {appointment.status === "confirmed" && (
                              <Link
                                to={`/consultation/${appointment._id}`}
                                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
                              >
                                <MessageCircle size={16} /> Join now · chat & call
                              </Link>
                            )}
                            {appointment.status === "completed" && (
                              <Link
                                to={`/consultation/${appointment._id}`}
                                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50"
                              >
                                <MessageCircle size={16} /> Open chat
                              </Link>
                            )}
                            {canReschedule(appointment) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setNotice("");
                                  setRescheduling(appointment);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50"
                              >
                                <CalendarClock size={15} /> Reschedule
                              </button>
                            )}
                            {["payment_pending", "requested", "confirmed"].includes(appointment.status) && (
                              <button
                                type="button"
                                onClick={() => cancelAppointment(appointment._id)}
                                disabled={isBusy}
                                className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                              >
                                {isBusy && appointment.status !== "payment_pending" ? "Cancelling..." : "Cancel"}
                              </button>
                            )}
                            {appointmentHasReceipt(appointment) && (
                              <ReceiptButton path={`/appointments/${appointment._id}/receipt`} token={token} onError={setError} />
                            )}
                          </div>
                        </div>
                        {appointment.status === "completed" && appointment.doctor?._id && (
                          <ReviewForm
                            targetType="doctor"
                            target={appointment.doctor._id}
                            token={token}
                            title={`How was your consultation with ${appointment.doctor.name}?`}
                          />
                        )}
                        {appointment.ePrescription?.issuedAt && (
                          <PrescriptionCard
                            appointment={appointment}
                            token={token}
                            orderLink={`/prescriptions/${appointment._id}/order`}
                          />
                        )}
                      </article>
                    </li>
                  );
                })}
              </ul>
            )}
            {rescheduling && (
              <RescheduleDialog
                appointment={rescheduling}
                token={token}
                onClose={() => setRescheduling(null)}
                onMoved={({ appointment, message }) => {
                  replace(appointment);
                  setRescheduling(null);
                  setNotice(message);
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default MyAppointments;
