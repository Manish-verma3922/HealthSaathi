import VoiceSearchButton from "../VoiceSearchButton";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  FlaskConical,
  Siren,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Lock,
  Pill,
  Search,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { AmbulanceVisual, AssistantVisual, ConsultVisual, DailyHealthVisual, DeliveryVisual, FamilyVisual, HomeCareVisual, LabVisual, WalletVisual } from "./heroVisuals";

// Each slide shows for this long before the next one.
const SLIDE_MS = 5000;

const slides = [
  {
    eyebrow: "Online consultation",
    title: "See a doctor",
    highlight: "in minutes, not hours.",
    description: "Video, voice or chat with registered doctors — instantly or at a time that suits you. Your prescription arrives as a PDF.",
    cta: { label: "Consult a doctor", href: "/doctors" },
    glow: "from-indigo-600/50 via-blue-600/30 to-cyan-500/30",
    accent: "bg-indigo-500",
    Visual: ConsultVisual,
  },
  {
    eyebrow: "Medicine delivery",
    title: "Medicines delivered",
    highlight: "to your door, fast.",
    description: "Order from licensed pharmacies near you or just upload your prescription. Track your rider live, or collect at your railway station while travelling.",
    cta: { label: "Order medicines", href: "/medicines" },
    glow: "from-emerald-600/45 via-teal-600/30 to-cyan-500/30",
    accent: "bg-emerald-500",
    Visual: DeliveryVisual,
  },
  {
    eyebrow: "Lab tests at home",
    title: "Lab tests at home,",
    highlight: "reports on your phone.",
    description: "Compare prices across verified labs, book a slot for home sample collection and download pathologist-verified reports.",
    cta: { label: "Book a lab test", href: "/lab-tests" },
    glow: "from-violet-600/45 via-purple-600/30 to-indigo-600/35",
    accent: "bg-violet-500",
    Visual: LabVisual,
  },
  {
    eyebrow: "Ambulance",
    title: "One-tap ambulance,",
    highlight: "tracked live by family.",
    description: "SOS sends the nearest verified ambulance at a fixed fare. Share a live link so your family can follow it. Always call 108 / 112 in a critical emergency.",
    cta: { label: "Book an ambulance", href: "/ambulance" },
    glow: "from-red-600/45 via-rose-600/30 to-orange-500/30",
    accent: "bg-red-500",
    Visual: AmbulanceVisual,
  },
  {
    eyebrow: "Nursing & home care",
    title: "A nurse at home,",
    highlight: "when you need one.",
    description: "Book nurse visits, injections, wound dressing, physiotherapy, elder care or mother & newborn care at your address, for one visit or many.",
    cta: { label: "Book home care", href: "/home-care" },
    glow: "from-rose-600/45 via-pink-600/30 to-amber-500/25",
    accent: "bg-rose-500",
    Visual: HomeCareVisual,
  },
  {
    eyebrow: "AI health assistant",
    title: "Not feeling well?",
    highlight: "Ask in Hindi or English.",
    description: "Describe your symptoms and the assistant tells you what to do next: care at home, which doctor to see, or when to go to hospital.",
    cta: { label: "Ask the assistant", href: "/ai-assistant" },
    glow: "from-cyan-600/45 via-blue-600/30 to-indigo-600/35",
    accent: "bg-cyan-500",
    Visual: AssistantVisual,
  },
  {
    eyebrow: "Reminders, vitals & vaccines",
    title: "Never miss a dose,",
    highlight: "or a vaccine date.",
    description: "Get a notification for every medicine dose, track BP and sugar over months, and follow your child's full vaccination schedule.",
    cta: { label: "Set up reminders", href: "/reminders" },
    glow: "from-indigo-600/45 via-violet-600/30 to-pink-600/30",
    accent: "bg-violet-500",
    Visual: DailyHealthVisual,
  },
  {
    eyebrow: "Family health records",
    title: "Care for your family,",
    highlight: "all from one account.",
    description: "Book for your parents and children, keep reports and allergies safe, and let your doctor see what matters.",
    cta: { label: "Set up your family", href: "/family" },
    glow: "from-pink-600/40 via-fuchsia-600/30 to-indigo-600/35",
    accent: "bg-pink-500",
    Visual: FamilyVisual,
  },
  {
    eyebrow: "Wallet, offers & refer",
    title: "Save on every order,",
    highlight: "and share the savings.",
    description: "Apply offer coupons at checkout, pay from your wallet, and earn credit when friends you refer place their first order.",
    cta: { label: "Open my wallet", href: "/wallet" },
    glow: "from-amber-500/40 via-orange-600/30 to-indigo-600/35",
    accent: "bg-amber-500",
    Visual: WalletVisual,
  },
];

const searchModes = {
  medicines: { label: "Medicines", icon: Pill, placeholder: "Search medicines, e.g. Paracetamol, Vitamin D", path: "/medicines" },
  doctors: { label: "Doctors", icon: Stethoscope, placeholder: "Search doctors or specialties, e.g. Cardiologist", path: "/doctors" },
  labs: { label: "Lab tests", icon: FlaskConical, placeholder: "Search tests, e.g. CBC, Thyroid, Full Body Checkup", path: "/lab-tests" },
};

// True when focus came from the keyboard (Tab), not a mouse click or tap.
const isKeyboardFocus = (element) => {
  try {
    return element.matches(":focus-visible");
  } catch {
    return false;
  }
};

const HomeHero = () => {
  const [active, setActive] = useState(0);
  // Paused by the Pause button, or while a keyboard user is inside the slider.
  const [userPaused, setUserPaused] = useState(false);
  const [keyboardInside, setKeyboardInside] = useState(false);
  const paused = userPaused || keyboardInside;
  // Time already shown of the current slide, so resuming continues instead of starting over.
  const elapsed = useRef(0);
  const shownSlide = useRef(0);
  const [mode, setMode] = useState("medicines");
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const slide = slides[active];
  const { Visual } = slide;
  const searchMode = searchModes[mode];

  useEffect(() => {
    if (shownSlide.current !== active) {
      shownSlide.current = active;
      elapsed.current = 0;
    }
    if (paused) return undefined;
    const startedAt = Date.now();
    const timer = window.setTimeout(
      () => setActive((current) => (current + 1) % slides.length),
      Math.max(0, SLIDE_MS - elapsed.current),
    );
    return () => {
      window.clearTimeout(timer);
      elapsed.current += Date.now() - startedAt;
    };
  }, [active, paused]);

  const go = (step) => setActive((current) => (current + step + slides.length) % slides.length);

  const handleSearch = (event) => {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `${searchMode.path}?search=${encodeURIComponent(query)}` : searchMode.path);
  };

  return (
    <>
    <section
      aria-roledescription="carousel"
      aria-label="Health Saathi highlights"
      onFocus={(event) => setKeyboardInside(isKeyboardFocus(event.target))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardInside(false);
      }}
      className="relative isolate overflow-hidden bg-slate-950 text-white"
    >
      {/* Moving aurora behind the slide; its colour follows the active slide. */}
      <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
      <div key={`glow-${active}`} className={`absolute inset-0 -z-10 bg-gradient-to-br ${slide.glow} animate-fade-in`} aria-hidden="true" />
      <div className="absolute -left-32 top-10 -z-10 h-96 w-96 rounded-full bg-indigo-600/40 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -right-24 bottom-0 -z-10 h-[28rem] w-[28rem] rounded-full bg-cyan-500/30 blur-3xl animate-blob [animation-delay:-5s]" aria-hidden="true" />
      <div className="absolute left-1/2 top-1/3 -z-10 h-72 w-72 rounded-full bg-pink-500/20 blur-3xl animate-blob [animation-delay:-9s]" aria-hidden="true" />

      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-32 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:pb-40 lg:pt-20">
        <div key={active} aria-live="polite">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white/90 backdrop-blur animate-fade-up">
            <Sparkles size={14} className="text-cyan-300" /> {slide.eyebrow}
          </p>
          <h1 className="mt-6 max-w-2xl text-4xl font-extrabold leading-[1.07] tracking-tight sm:text-5xl lg:text-6xl animate-fade-up [animation-delay:80ms]">
            {slide.title} <span className="block text-gradient-light">{slide.highlight}</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-slate-300 sm:text-lg animate-fade-up [animation-delay:160ms]">
            {slide.description}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3 animate-fade-up [animation-delay:240ms]">
            <Link
              to={slide.cta.href}
              className="keep-light group inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-white/10 transition hover:-translate-y-0.5 hover:shadow-xl"
            >
              {slide.cta.label} <ArrowRight size={17} className="transition group-hover:translate-x-1" />
            </Link>
            <Link to="/about" className="rounded-2xl border border-white/20 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10">
              How it works
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300 animate-fade-up [animation-delay:320ms]">
            <li className="inline-flex items-center gap-2"><BadgeCheck size={17} className="text-emerald-400" /> Registered doctors</li>
            <li className="inline-flex items-center gap-2"><Pill size={17} className="text-emerald-400" /> Licensed pharmacies</li>
            <li className="inline-flex items-center gap-2"><FlaskConical size={17} className="text-emerald-400" /> Verified labs</li>
            <li className="inline-flex items-center gap-2"><Siren size={17} className="text-emerald-400" /> Verified ambulances</li>
            <li className="inline-flex items-center gap-2"><Lock size={17} className="text-emerald-400" /> Secure payments & refunds</li>
          </ul>
        </div>

        <div key={`visual-${active}`} className="animate-fade-up [animation-delay:120ms]">
          <Visual />
        </div>
      </div>

      {/* Slider controls */}
      <div className="absolute inset-x-0 bottom-24 lg:bottom-28">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-1 gap-1.5 sm:gap-2">
            {slides.map((item, index) => (
              <button
                key={item.eyebrow}
                type="button"
                aria-label={`Show slide ${index + 1}: ${item.eyebrow}`}
                aria-current={active === index}
                onClick={() => setActive(index)}
                className="group relative h-1.5 max-w-20 flex-1 overflow-hidden rounded-full bg-white/20"
              >
                <span
                  key={`${index}-${active}`}
                  className={`absolute inset-y-0 left-0 rounded-full ${item.accent} ${active === index ? "animate-progress" : index < active ? "w-full" : "w-0"}`}
                  style={active === index ? { animationDuration: `${SLIDE_MS}ms`, animationPlayState: paused ? "paused" : "running" } : undefined}
                />
              </button>
            ))}
          </div>
          <span className="hidden text-xs font-semibold text-white/60 sm:inline">{String(active + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}</span>
          <button
            type="button"
            aria-label={userPaused ? "Play hero slides" : "Pause hero slides"}
            aria-pressed={userPaused}
            onClick={() => setUserPaused((current) => !current)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white/10"
          >
            {userPaused ? <Play size={17} /> : <Pause size={17} />}
          </button>
          <button type="button" aria-label="Previous hero slide" onClick={() => go(-1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white/10">
            <ChevronLeft size={19} />
          </button>
          <button type="button" aria-label="Next hero slide" onClick={() => go(1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white/10">
            <ChevronRight size={19} />
          </button>
        </div>
      </div>

    </section>

    {/* Search card overlapping the bottom of the hero */}
    <div className="relative z-10 -mt-16 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl rounded-3xl border border-slate-200 bg-white p-2.5 text-slate-900 shadow-2xl shadow-indigo-950/20">
          <div role="tablist" aria-label="Search for" className="flex gap-1 px-1 pt-1">
            {Object.entries(searchModes).map(([key, item]) => {
              const Icon = item.icon;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={mode === key}
                  onClick={() => setMode(key)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${mode === key ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}
                >
                  <Icon size={15} /> {item.label}
                </button>
              );
            })}
          </div>
          <form onSubmit={handleSearch} className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <label className="flex min-w-0 flex-1 items-center gap-3 px-3">
              <Search className="shrink-0 text-slate-400" size={20} />
              <span className="sr-only">Search {searchMode.label.toLowerCase()}</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={searchMode.placeholder}
                className="h-12 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
              <VoiceSearchButton
                onResult={(text) => {
                  setSearch(text);
                  navigate(`${searchMode.path}?search=${encodeURIComponent(text)}`);
                }}
              />
            </label>
            <button
              type="submit"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 bg-[length:200%_auto] px-7 text-sm font-bold text-white transition-[background-position] duration-500 hover:bg-right focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Search <ArrowRight size={17} />
            </button>
          </form>
        </div>
    </div>
    </>
  );
};

export default HomeHero;
