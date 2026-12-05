import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarCheck,
  Clock3,
  Languages,
  MapPin,
  ShieldCheck,
  Stethoscope,
  Zap,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import Navbar from "../components/Navbar";
import BookingDialog from "../components/doctors/BookingDialog";
import { useInstantConsult } from "../components/doctors/useInstantConsult";
import { useFamily } from "../components/family/useFamily";
import StarRating from "../components/reviews/StarRating";
import ReviewsList from "../components/reviews/ReviewsList";
import { useAuth } from "../context/useAuth";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import WhatsAppShareLink from "../components/share/WhatsAppShareLink";
import { siteLink } from "../utils/whatsapp";
import { api } from "../api/client";
import LoadingSkeleton from "../components/ui/LoadingSkeleton.jsx";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const to12h = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
};

// Weekly consulting hours grouped by day, Monday first.
const hoursByDay = (availability) => [1, 2, 3, 4, 5, 6, 0].map((day) => ({
  day,
  ranges: (availability?.weekly ?? []).filter((range) => range.day === day),
}));

const DoctorProfile = () => {
  const { doctorId } = useParams();
  const { token, user } = useAuth();
  const isPatient = Boolean(token && user?.role === "patient");
  const { members } = useFamily(token, isPatient);
  const [doctor, setDoctor] = useState(null);
  const [error, setError] = useState("");
  const [isBooking, setIsBooking] = useState(false);
  const [memberId, setMemberId] = useState("");
  const [notice, setNotice] = useState("");
  const consult = useInstantConsult(setNotice);
  // Today's weekday in India, to highlight today's hours.
  const [today] = useState(() => new Date(Date.now() + 330 * 60_000).getUTCDay());
  useDocumentTitle(doctor?.name ?? (error ? "Doctor not found" : "Doctor"));

  useEffect(() => {
    const controller = new AbortController();
    api.get(`/doctors/${doctorId}`, { signal: controller.signal })
      .then(({ doctor: result }) => {
        setDoctor({ ...result, id: result._id });
        setError("");
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      });
    return () => controller.abort();
  }, [doctorId]);

  if (error || !doctor) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
          {error ? (
            <>
              <Stethoscope size={40} className="text-indigo-600" />
              <h1 className="mt-4 text-2xl font-extrabold text-slate-950">Doctor not found</h1>
              <p className="mt-2 text-slate-600">{error}</p>
              <Link to="/doctors" className="mt-6 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white">Browse doctors</Link>
            </>
          ) : (
            <LoadingSkeleton label="Loading doctor profile…" />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <section className="relative isolate overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-indigo-600/50 via-blue-700/30 to-cyan-500/25" aria-hidden="true" />
        <div className="absolute -left-24 -top-24 -z-10 h-80 w-80 rounded-full bg-indigo-500/40 blur-3xl animate-blob" aria-hidden="true" />
        <div className="absolute -right-24 bottom-0 -z-10 h-80 w-80 rounded-full bg-cyan-400/25 blur-3xl animate-blob [animation-delay:-6s]" aria-hidden="true" />

        <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
          <Link to="/doctors" className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/80 hover:text-white">
            <ArrowLeft size={16} /> All doctors
          </Link>
          <div className="mt-6 flex flex-col gap-8 md:flex-row md:items-center">
            <div className="relative shrink-0 animate-fade-up">
              <img src={doctor.profileImage} alt={doctor.name} className={`h-36 w-36 rounded-[2rem] border-4 object-cover shadow-2xl ${doctor.isAvailableNow ? "border-green-400" : "border-white/30"}`} />
              {doctor.isAvailableNow && (
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-green-500 px-3 py-1 text-xs font-bold shadow-lg">● Online now</span>
              )}
            </div>
            <div className="min-w-0 flex-1 animate-fade-up [animation-delay:80ms]">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-cyan-300">{doctor.specialization}</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{doctor.name}</h1>
              <p className="mt-2 text-white/80">{doctor.qualification}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 ring-1 ring-white/15"><Clock3 size={15} /> {doctor.experience} years experience</span>
                <span className="rounded-full bg-white px-3 py-1.5"><StarRating value={doctor.rating ?? 0} count={doctor.reviewCount ?? 0} size={13} /></span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1.5 text-emerald-100 ring-1 ring-emerald-300/30"><BadgeCheck size={15} /> {doctor.registrationNumber ? `Reg. No. ${doctor.registrationNumber}` : "Registration checked"}</span>
                {doctor.isDemo && <span className="rounded-full bg-amber-400/20 px-3 py-1.5 text-amber-100">Sample profile</span>}
              </div>
              <WhatsAppShareLink
                className="mt-4"
                label="Share this doctor"
                text={`${doctor.name}, ${doctor.specialization} (${doctor.experience} years). Book a consultation on Health Saathi: ${siteLink(`/doctors/${doctor.id ?? doctorId}`)}`}
              />
            </div>
            <div className="w-full shrink-0 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-xl md:w-72 animate-fade-up [animation-delay:160ms]">
              <p className="text-sm text-white/70">Consultation fee</p>
              <p className="text-3xl font-extrabold">₹{doctor.consultationFee}</p>
              {doctor.isAvailableNow && (
                <button
                  type="button"
                  onClick={() => consult.start(doctor, memberId)}
                  disabled={Boolean(consult.startingId)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 px-4 py-3 text-sm font-bold shadow-lg disabled:opacity-60"
                >
                  <Zap size={16} /> {consult.startingId ? "Connecting..." : "Consult now"}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setNotice("");
                  setIsBooking(true);
                }}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-indigo-700 shadow-lg transition hover:-translate-y-0.5"
              >
                <CalendarCheck size={16} /> Book Appointment
              </button>
            </div>
          </div>
        </div>
      </section>

      <main className="relative mx-auto -mt-10 max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
        {notice && (
          <p role="status" className="mb-5 rounded-2xl border border-indigo-200 bg-white px-5 py-4 text-sm text-slate-800 shadow-xl">
            {notice}{" "}
            {isPatient && <Link to="/my-appointments" className="font-bold text-indigo-700 hover:underline">View my appointments</Link>}
          </p>
        )}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5">
              <h2 className="text-lg font-extrabold text-slate-950">About {doctor.name.split(" ").slice(0, 2).join(" ")}</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-700">
                {doctor.about || `${doctor.name} is a ${doctor.specialization.toLowerCase()} with ${doctor.experience} years of experience (${doctor.qualification}).`}
              </p>
              {doctor.languages?.length > 0 && (
                <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <Languages size={16} className="text-indigo-600" /> Speaks
                  {doctor.languages.map((language) => (
                    <span key={language} className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">{language}</span>
                  ))}
                </p>
              )}
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-slate-950">Patient reviews</h2>
              <div className="mt-4">
                <ReviewsList targetType="doctor" target={doctor.id} />
              </div>
            </section>
          </div>

          <aside className="space-y-6">
            {(doctor.clinicName || doctor.clinicAddress) && (
              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="flex items-center gap-2 font-extrabold text-slate-950"><MapPin size={18} className="text-indigo-600" /> Clinic</h2>
                {doctor.clinicName && <p className="mt-3 font-semibold text-slate-900">{doctor.clinicName}</p>}
                {doctor.clinicAddress && <p className="mt-1 text-sm leading-6 text-slate-600">{doctor.clinicAddress}</p>}
                {doctor.clinicAddress && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${doctor.clinicName ?? ""} ${doctor.clinicAddress}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block text-sm font-bold text-indigo-700 hover:underline"
                  >
                    Open in Google Maps
                  </a>
                )}
              </section>
            )}

            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 font-extrabold text-slate-950"><Clock3 size={18} className="text-indigo-600" /> Consulting hours</h2>
              {doctor.availability?.weekly?.length ? (
                <ul className="mt-3 divide-y divide-slate-100 text-sm">
                  {hoursByDay(doctor.availability).map(({ day, ranges }) => (
                    <li key={day} className={`flex justify-between gap-3 py-2 ${day === today ? "font-bold text-indigo-700" : "text-slate-700"}`}>
                      <span>{DAYS[day]}{day === today && " · today"}</span>
                      <span className="text-right">{ranges.length ? ranges.map((range) => `${to12h(range.start)} – ${to12h(range.end)}`).join(", ") : <span className="text-slate-400">Closed</span>}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-500">This doctor has not published consulting hours yet.</p>
              )}
            </section>

            <p className="flex items-start gap-2 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">
              <ShieldCheck size={18} className="mt-0.5 shrink-0" /> Online consultation fees are refunded in full if the doctor declines or does not respond.
            </p>
          </aside>
        </div>
      </main>

      {isBooking && (
        <BookingDialog
          doctor={doctor}
          members={members}
          memberId={memberId}
          setMemberId={setMemberId}
          onClose={() => setIsBooking(false)}
          onBooked={(message) => {
            setIsBooking(false);
            setNotice(message);
          }}
        />
      )}
    </div>
  );
};

export default DoctorProfile;
