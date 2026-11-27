import { useEffect, useState } from "react";
import { ClipboardList, HeartPulse, Stethoscope, Truck } from "lucide-react";
import { Link } from "react-router-dom";

const slides = [
  {
    icon: Stethoscope,
    title: "Doctors, whenever you need them.",
    text: "Consult by video, voice or chat — or book a clinic visit in the doctor's real hours.",
    color: "from-indigo-500 to-cyan-400",
  },
  {
    icon: Truck,
    title: "Medicines at your door.",
    text: "Order from licensed pharmacies near you and follow your rider live on the map.",
    color: "from-emerald-400 to-teal-500",
  },
  {
    icon: ClipboardList,
    title: "Your family's health, organised.",
    text: "Prescriptions, reports and allergies for everyone you care for, in one account.",
    color: "from-pink-500 to-fuchsia-500",
  },
];

// The animated, slide-show side panel on the sign-in and sign-up pages.
const AuthShowcase = ({ className = "" }) => {
  const [active, setActive] = useState(0);
  const slide = slides[active];
  const Icon = slide.icon;

  useEffect(() => {
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % slides.length), 5000);
    return () => window.clearTimeout(timer);
  }, [active]);

  return (
    <div className={`relative isolate hidden overflow-hidden bg-slate-950 p-10 text-white lg:flex lg:flex-col lg:justify-between ${className}`}>
      <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
      <div className="absolute -left-24 -top-24 -z-10 h-80 w-80 rounded-full bg-indigo-600/50 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -bottom-24 -right-16 -z-10 h-80 w-80 rounded-full bg-cyan-500/35 blur-3xl animate-blob [animation-delay:-6s]" aria-hidden="true" />
      <div className="absolute left-1/3 top-1/2 -z-10 h-56 w-56 rounded-full bg-pink-500/20 blur-3xl animate-blob [animation-delay:-10s]" aria-hidden="true" />

      <Link to="/" className="inline-flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-400 shadow-lg">
          <HeartPulse size={24} />
        </span>
        <span>
          <span className="block text-xl font-extrabold tracking-tight">Health Saathi</span>
          <span className="block text-xs text-slate-400">Your healthcare companion</span>
        </span>
      </Link>

      <div key={active} className="max-w-md" aria-live="polite">
        <span className={`flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${slide.color} shadow-xl animate-fade-up`}>
          <Icon size={30} />
        </span>
        <p className="mt-8 text-4xl font-extrabold leading-tight animate-fade-up [animation-delay:80ms]">{slide.title}</p>
        <p className="mt-4 text-base leading-7 text-slate-300 animate-fade-up [animation-delay:160ms]">{slide.text}</p>
      </div>

      <div className="flex items-center gap-2">
        {slides.map((item, index) => (
          <button
            key={item.title}
            type="button"
            aria-label={`Show highlight ${index + 1}`}
            onClick={() => setActive(index)}
            className={`h-1.5 rounded-full transition-all duration-500 ${index === active ? "w-10 bg-white" : "w-4 bg-white/30 hover:bg-white/50"}`}
          />
        ))}
      </div>
    </div>
  );
};

export default AuthShowcase;
