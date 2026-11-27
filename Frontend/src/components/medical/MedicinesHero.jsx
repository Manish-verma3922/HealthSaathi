import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, FileUp, MapPin, Pill, ScrollText, TrainFront } from "lucide-react";

const SLIDE_MS = 6000;

const slides = [
  {
    badge: "Pharmacies near you",
    title: "Compare medicines from stores nearby",
    text: "See price, stock and distance side by side, then order from the one that suits you.",
    icon: MapPin,
    glow: "from-indigo-600/60 via-blue-600/40 to-cyan-500/30",
    iconColor: "from-indigo-500 to-cyan-400",
  },
  {
    badge: "Prescription medicines",
    title: "Upload your prescription, we do the rest",
    text: "Add a photo or PDF at checkout. The pharmacist checks it before your order is accepted.",
    icon: FileUp,
    glow: "from-emerald-600/55 via-teal-600/40 to-cyan-500/30",
    iconColor: "from-emerald-400 to-teal-500",
  },
  {
    badge: "Railway station handover",
    title: "Travelling? Collect at your station",
    text: "Choose your train, coach and arrival time — a rider meets you on the platform.",
    icon: TrainFront,
    glow: "from-amber-500/50 via-orange-600/35 to-rose-600/35",
    iconColor: "from-amber-400 to-orange-500",
  },
  {
    badge: "From your doctor",
    title: "Prescribed online? Order in one tap",
    text: "Open the prescription in My Appointments and send it straight to a nearby pharmacy.",
    icon: ScrollText,
    glow: "from-pink-600/50 via-fuchsia-600/35 to-indigo-600/40",
    iconColor: "from-pink-500 to-fuchsia-500",
  },
];

// Auto-playing banner at the top of the medicines page; the search box stays put below it.
const MedicinesHero = ({ children }) => {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const slide = slides[active];
  const Icon = slide.icon;

  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setTimeout(() => setActive((current) => (current + 1) % slides.length), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [active, paused]);

  const go = (step) => setActive((current) => (current + step + slides.length) % slides.length);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Medicine services"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative isolate overflow-hidden rounded-[2rem] bg-slate-950 px-6 py-10 text-white shadow-2xl shadow-indigo-900/20 md:px-12 md:py-12"
    >
      <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
      <div key={`glow-${active}`} className={`absolute inset-0 -z-10 bg-gradient-to-br ${slide.glow} animate-fade-in`} aria-hidden="true" />
      <div className="absolute -left-20 -top-24 -z-10 h-72 w-72 rounded-full bg-indigo-500/40 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -bottom-24 right-10 -z-10 h-80 w-80 rounded-full bg-cyan-400/25 blur-3xl animate-blob [animation-delay:-6s]" aria-hidden="true" />
      <Pill size={120} className="absolute bottom-6 right-12 -z-10 hidden rotate-45 text-white/10 animate-float-slow md:block" aria-hidden="true" />

      <div className="flex flex-wrap items-start justify-between gap-6">
        <div key={active} className="max-w-3xl" aria-live="polite">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold backdrop-blur animate-fade-up">
            <span className={`flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br ${slide.iconColor}`}><Icon size={13} /></span>
            {slide.badge}
          </span>
          <h1 className="mt-5 text-3xl font-extrabold leading-tight md:text-5xl animate-fade-up [animation-delay:80ms]">{slide.title}</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-white/80 md:text-lg animate-fade-up [animation-delay:160ms]">{slide.text}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Previous banner" onClick={() => go(-1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 transition hover:bg-white/10"><ChevronLeft size={18} /></button>
          <button type="button" aria-label="Next banner" onClick={() => go(1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 transition hover:bg-white/10"><ChevronRight size={18} /></button>
        </div>
      </div>

      <div className="mt-8">{children}</div>

      <div className="mt-6 flex gap-2">
        {slides.map((item, index) => (
          <button
            key={item.badge}
            type="button"
            aria-label={`Show banner ${index + 1}: ${item.badge}`}
            onClick={() => setActive(index)}
            className="relative h-1.5 w-16 overflow-hidden rounded-full bg-white/20"
          >
            <span
              key={`${index}-${active}`}
              className={`absolute inset-y-0 left-0 rounded-full bg-white ${active === index ? "animate-progress" : index < active ? "w-full" : "w-0"}`}
              style={active === index ? { animationDuration: `${SLIDE_MS}ms`, animationPlayState: paused ? "paused" : "running" } : undefined}
            />
          </button>
        ))}
      </div>
    </section>
  );
};

export default MedicinesHero;
