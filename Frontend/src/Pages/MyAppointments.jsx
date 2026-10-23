import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import SignInRequired from "../components/account/SignInRequired";
import StatusBadge from "../components/account/StatusBadge";
import { useAuth } from "../context/useAuth";
import { api } from "../api/client";

const formatDateTime = (value) =>
  new Date(value).toLocaleString("en-IN", { dateStyle: "full", timeStyle: "short" });

const MyAppointments = () => {
  const { token, user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState("");
  const isPatient = Boolean(token && user?.role === "patient");

  useEffect(() => {
    if (!isPatient) return undefined;
    const controller = new AbortController();
    api.get("/appointments", { token, signal: controller.signal })
      .then(({ appointments: results }) => {
        setAppointments(results);
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [isPatient, token]);

  const cancelAppointment = async (appointmentId) => {
    setCancellingId(appointmentId);
    setError("");
    try {
      const { appointment } = await api.patch(`/appointments/${appointmentId}/cancel`, undefined, { token });
      setAppointments((current) =>
        current.map((item) => (item._id === appointmentId ? appointment : item)),
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setCancellingId("");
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
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">
              My account
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">My appointments</h1>
            <p className="mt-2 text-sm text-slate-600">
              Requests show “awaiting confirmation” until the doctor confirms or declines them.
            </p>

            {error && (
              <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                {error}
              </p>
            )}

            {isLoading ? (
              <p role="status" className="mt-10 text-center text-slate-600">Loading your appointments...</p>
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
                {appointments.map((appointment) => (
                  <li key={appointment._id}>
                    <article className="flex flex-wrap items-center gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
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
                        <p className="mt-1 text-sm text-slate-600">
                          {appointment.doctor?.specialization}
                          {appointment.doctor?.consultationFee !== undefined &&
                            ` · Fee ₹${appointment.doctor.consultationFee}`}
                        </p>
                        <p className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-800">
                          <Clock3 size={16} className="shrink-0 text-blue-700" />
                          {formatDateTime(appointment.scheduledAt)} ·{" "}
                          {appointment.consultationMode === "online" ? "Online" : "In person"}
                        </p>
                        {appointment.statusReason && (
                          <p className="mt-2 text-sm text-red-700">Doctor’s note: {appointment.statusReason}</p>
                        )}
                        {appointment.doctorNote && (
                          <p className="mt-2 rounded-lg bg-green-50 p-3 text-sm text-green-900">
                            <strong>Doctor’s advice:</strong> {appointment.doctorNote}
                          </p>
                        )}
                      </div>
                      {["requested", "confirmed"].includes(appointment.status) && (
                        <button
                          type="button"
                          onClick={() => cancelAppointment(appointment._id)}
                          disabled={cancellingId === appointment._id}
                          className="rounded-lg px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                        >
                          {cancellingId === appointment._id ? "Cancelling..." : "Cancel"}
                        </button>
                      )}
                    </article>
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

export default MyAppointments;
