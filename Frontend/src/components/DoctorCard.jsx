import { Clock3 } from "lucide-react";

const DoctorCard = ({ doctor, onBookAppointment }) => (
  <article className="flex aspect-square flex-col items-center rounded-lg border border-slate-200 bg-white p-3 text-center shadow-sm transition hover:border-orange-300 hover:shadow-md sm:p-4">
    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100 sm:h-20 sm:w-20">
      <img
        src={doctor.profileImage}
        alt={doctor.name}
        loading="lazy"
        className="h-full w-full object-cover"
      />
    </div>

    <div className="mt-2 min-h-0 w-full min-w-0">
      <p className="truncate text-[11px] font-semibold uppercase text-orange-700">
        {doctor.specialization}
      </p>
      <h2 className="mt-1 truncate text-base font-bold text-slate-900 sm:text-lg">
        {doctor.name}
      </h2>
      <p className="mt-1 truncate text-xs text-slate-600 sm:text-sm">
        {doctor.qualification}
      </p>
      {doctor.isDemo && (
        <p className="mt-1 text-[10px] font-semibold text-amber-700">
          Sample profile
        </p>
      )}
      <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-600 sm:text-sm">
        <Clock3 size={14} className="text-slate-400" />
        {doctor.experience} years experience
      </p>
    </div>

    <div className="mt-auto w-full border-t border-slate-200 pt-2">
      <p className="text-lg font-bold text-slate-900">
        ₹{doctor.consultationFee}
        <span className="ml-1 text-[11px] font-normal text-slate-500">
          / consultation
        </span>
      </p>
      <button
        type="button"
        onClick={() => onBookAppointment(doctor)}
        className="mt-2 w-full rounded-md bg-orange-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-2 sm:text-sm"
      >
        Book Appointment
      </button>
    </div>
  </article>
);

export default DoctorCard;
