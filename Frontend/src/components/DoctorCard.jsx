import { Clock3, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import StarRating from "./reviews/StarRating";

const DoctorCard = ({ doctor, onBookAppointment, onConsultNow, onShowReviews, isStartingConsult = false }) => (
  <article className="group relative flex h-full min-h-full flex-col items-center overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-4 text-center shadow-sm transition duration-500 hover:-translate-y-1.5 hover:border-indigo-200 hover:shadow-2xl hover:shadow-indigo-900/10 sm:p-5">
    {/* Gradient band behind the photo */}
    <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-400 opacity-90 transition duration-500 group-hover:h-24" aria-hidden="true" />
    <div className="absolute inset-x-0 top-0 h-20 bg-grid-dark opacity-40" aria-hidden="true" />

    <div className="relative mt-4">
      <div className={`flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 shadow-lg transition duration-500 group-hover:scale-105 sm:h-24 sm:w-24 ${doctor.isAvailableNow ? "ring-4 ring-green-400/70" : "ring-4 ring-white"}`}>
        <img
          src={doctor.profileImage}
          alt={doctor.name}
          loading="lazy"
          className="h-full w-full rounded-full object-cover"
        />
      </div>
      {doctor.isAvailableNow && (
        <span className="absolute bottom-1 right-1 h-4 w-4 rounded-full border-2 border-white bg-green-500" aria-hidden="true">
          <span className="absolute inset-0 rounded-full bg-green-400 animate-ping-slow" />
        </span>
      )}
    </div>
    {doctor.isAvailableNow && (
      <span className="relative mt-2 inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-0.5 text-[11px] font-bold text-green-700 ring-1 ring-green-200">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-500" /> Online now
      </span>
    )}

    <div className="relative mt-2 min-h-0 w-full min-w-0">
      <p className="truncate text-[11px] font-bold uppercase tracking-wide text-indigo-600">
        {doctor.specialization}
      </p>
      <h2 className="mt-1 truncate text-base font-extrabold text-slate-950 sm:text-lg">
        <Link to={`/doctors/${doctor.id}`} className="transition hover:text-indigo-700">{doctor.name}</Link>
      </h2>
      <p className="mt-1 truncate text-xs text-slate-500 sm:text-sm">
        {doctor.qualification}
      </p>
      {doctor.isDemo && (
        <p className="mt-1 text-[10px] font-semibold text-amber-700">
          Sample profile
        </p>
      )}
      <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-0.5 text-xs text-slate-600">
        <Clock3 size={13} className="text-indigo-500" />
        {doctor.experience} years experience
      </p>
      {onShowReviews && (
        <button
          type="button"
          onClick={() => onShowReviews(doctor)}
          aria-label={`Reviews of ${doctor.name}`}
          className="mt-1.5 flex w-full items-center justify-center rounded-lg py-1 transition hover:bg-amber-50"
        >
          <StarRating value={doctor.rating ?? 0} count={doctor.reviewCount ?? 0} size={13} />
        </button>
      )}
    </div>

    <div className="relative mt-auto w-full border-t border-dashed border-slate-200 pt-3">
      <p className="text-xl font-extrabold text-slate-950">
        ₹{doctor.consultationFee}
        <span className="ml-1 text-[11px] font-medium text-slate-500">
          / consultation
        </span>
      </p>
      {doctor.isAvailableNow && onConsultNow && (
        <button
          type="button"
          disabled={isStartingConsult}
          onClick={() => onConsultNow(doctor)}
          className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 px-3 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-green-400 focus:ring-offset-2 disabled:opacity-60 sm:text-sm"
        >
          <Zap size={15} /> {isStartingConsult ? "Connecting..." : "Consult now"}
        </button>
      )}
      <button
        type="button"
        onClick={() => onBookAppointment(doctor)}
        className={`mt-2 w-full rounded-xl ${doctor.isAvailableNow && onConsultNow ? "border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50" : "bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 text-white shadow-md shadow-indigo-600/20 hover:shadow-lg"} px-3 py-2.5 text-xs font-bold transition focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 sm:text-sm`}
      >
        Book Appointment
      </button>
    </div>
  </article>
);

export default DoctorCard;
