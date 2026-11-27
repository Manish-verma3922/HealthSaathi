import { Search, ShieldCheck, Sparkles } from "lucide-react";
import { iconForSpecialty } from "./doctorsData";

const Stat = ({ value, label, live = false }) => (
  <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
    <p className="flex items-center gap-2 text-2xl font-extrabold">
      {live && (
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inset-0 rounded-full bg-green-400 animate-ping-slow" />
          <span className="relative h-2.5 w-2.5 rounded-full bg-green-400" />
        </span>
      )}
      {value}
    </p>
    <p className="text-xs text-white/70">{label}</p>
  </div>
);

// The dark banner at the top of the doctor directory: search, live numbers and specialty shortcuts.
const DoctorsHero = ({ search, setSearch, doctors, specializations, specialization, setSpecialization }) => {
  const onlineCount = doctors.filter((doctor) => doctor.isAvailableNow).length;
  const faces = doctors.filter((doctor) => doctor.profileImage).slice(0, 4);

  return (
    <section className="relative isolate overflow-hidden bg-slate-950 text-white">
      <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-indigo-600/50 via-blue-700/30 to-cyan-500/25" aria-hidden="true" />
      <div className="absolute -left-32 -top-24 -z-10 h-96 w-96 rounded-full bg-indigo-500/40 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -right-24 bottom-0 -z-10 h-[26rem] w-[26rem] rounded-full bg-cyan-400/25 blur-3xl animate-blob [animation-delay:-6s]" aria-hidden="true" />

      <div className="mx-auto grid max-w-7xl gap-10 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:px-8 lg:pb-24 lg:pt-14">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold backdrop-blur animate-fade-up">
            <Sparkles size={14} className="text-cyan-300" /> Health Saathi / Doctors
          </p>
          <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl animate-fade-up [animation-delay:80ms]">
            Find a doctor <span className="text-gradient-light">you can trust.</span>
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-slate-300 animate-fade-up [animation-delay:160ms]">
            Compare specialists by experience, fee and verified patient ratings. Consult online right now or book a clinic visit.
          </p>

          <label className="mt-7 flex h-14 max-w-xl items-center gap-3 rounded-2xl bg-white px-5 text-slate-900 shadow-2xl shadow-indigo-950/40 ring-4 ring-white/10 transition focus-within:ring-cyan-300/40 animate-fade-up [animation-delay:240ms]">
            <Search size={20} className="shrink-0 text-indigo-500" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by doctor name or specialty"
              aria-label="Search doctors"
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400 sm:text-base"
            />
          </label>

          {specializations.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2 animate-fade-up [animation-delay:320ms]">
              {specializations.slice(0, 6).map(({ name }) => {
                const Icon = iconForSpecialty(name);
                const active = specialization === name;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSpecialization(active ? "" : name)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${active ? "bg-white text-indigo-700 shadow-lg" : "bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/20"}`}
                  >
                    <Icon size={14} /> {name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="relative animate-fade-up [animation-delay:200ms]">
          <div className="rounded-3xl border border-white/15 bg-white/10 p-6 shadow-2xl backdrop-blur-xl animate-float-slow">
            <div className="flex items-center gap-4">
              <div className="flex -space-x-3">
                {faces.map((doctor) => (
                  <img key={doctor.id} src={doctor.profileImage} alt="" className="h-12 w-12 rounded-full border-2 border-slate-900 object-cover" />
                ))}
              </div>
              <div>
                <p className="font-bold">Specialists near you</p>
                <p className="text-xs text-white/70">Registration checked by our team</p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3">
              <Stat value={doctors.length} label="Doctors" />
              <Stat value={onlineCount} label="Online now" live={onlineCount > 0} />
              <Stat value={specializations.length} label="Specialties" />
            </div>
            <p className="mt-5 flex items-center gap-2 rounded-2xl bg-emerald-400/15 px-4 py-3 text-xs font-semibold text-emerald-100">
              <ShieldCheck size={16} className="shrink-0" /> Full refund if the doctor declines or doesn't respond
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default DoctorsHero;
