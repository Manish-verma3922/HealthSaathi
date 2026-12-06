import { Bot, CalendarCheck, HeartPulse, Pill, Siren, Stethoscope } from "lucide-react";

const tiles = [
  { icon: Stethoscope, label: "Doctors", tone: "bg-indigo-100 text-indigo-600" },
  { icon: Pill, label: "Medicines", tone: "bg-emerald-100 text-emerald-600" },
  { icon: Bot, label: "AI Saathi", tone: "bg-violet-100 text-violet-600" },
  { icon: Siren, label: "Ambulance", tone: "bg-rose-100 text-rose-600" },
];

// A drawn phone showing the app's home screen (no screenshot to keep up to date).
const PhoneMockup = ({ className = "" }) => (
  <div className={`relative mx-auto w-[230px] ${className}`} aria-hidden="true">
    <div className="rounded-[2.6rem] bg-slate-900 p-2.5 shadow-2xl shadow-indigo-950/50 ring-1 ring-white/10">
      <div className="relative overflow-hidden rounded-[2.1rem] bg-slate-50">
        <div className="absolute left-1/2 top-2 z-10 h-4 w-20 -translate-x-1/2 rounded-full bg-slate-900" />
        <div className="bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 px-4 pb-5 pt-9 text-white">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/20"><HeartPulse size={15} /></span>
            <span className="text-xs font-bold">Health Saathi</span>
          </div>
          <p className="mt-4 text-[11px] text-blue-100">Namaste 🙏</p>
          <p className="text-sm font-bold leading-tight">Aaj aapki kya madad karein?</p>
        </div>
        <div className="-mt-3 grid grid-cols-2 gap-2 px-3">
          {tiles.map(({ icon: Icon, label, tone }) => (
            <div key={label} className="rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-slate-100">
              <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${tone}`}><Icon size={14} /></span>
              <p className="mt-1.5 text-[11px] font-semibold text-slate-800">{label}</p>
            </div>
          ))}
        </div>
        <div className="mx-3 mt-2 flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-slate-100">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-600"><CalendarCheck size={14} /></span>
          <span>
            <span className="block text-[11px] font-semibold text-slate-800">Dr. Meera · 5:30 PM</span>
            <span className="block text-[10px] text-slate-500">Video consultation today</span>
          </span>
        </div>
        <div className="mx-auto mb-2 mt-4 h-1 w-20 rounded-full bg-slate-300" />
      </div>
    </div>
  </div>
);

export default PhoneMockup;
