import { useEffect, useState } from "react";
import {
  ArrowRight,
  HeartPulse,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const heroSlides = [
  {
    eyebrow: "Care that moves with you",
    title: "Find care that fits",
    accent: "your everyday.",
    description:
      "Explore doctors, sample pharmacy listings and healthcare support—all from one friendly starting point.",
    icon: HeartPulse,
  },
  {
    eyebrow: "Meet your next specialist",
    title: "The right care",
    accent: "starts with a search.",
    description:
      "Browse doctor profiles, specialties, experience and consultation fees before you decide what to do next.",
    icon: Sparkles,
  },
  {
    eyebrow: "Medicine discovery",
    title: "Your pharmacy",
    accent: "options, in one place.",
    description:
      "Search sample medicine listings and explore address or pilot-station handover options at checkout.",
    icon: MapPin,
  },
];

const HomeHero = () => {
  const [search, setSearch] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);
  const navigate = useNavigate();
  const slide = heroSlides[activeSlide];
  const SlideIcon = slide.icon;

  useEffect(() => {
    const timer = window.setInterval(
      () => setActiveSlide((current) => (current + 1) % heroSlides.length),
      7000,
    );
    return () => window.clearInterval(timer);
  }, []);

  const handleSearch = (event) => {
    event.preventDefault();
    const query = search.trim();
    navigate(
      query ? `/medicines?search=${encodeURIComponent(query)}` : "/medicines",
    );
  };

  return (
    <section className="relative isolate overflow-hidden bg-[#f4f8ff]">
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -right-32 -top-40 h-136 w-136 rounded-full bg-cyan-200/35 blur-3xl" />
        <div className="absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-blue-200/40 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(#94a3b8_0.7px,transparent_0.7px)] bg-size-[24px_24px] opacity-20" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-24">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-4 py-2 text-sm font-semibold text-blue-800 shadow-sm">
            <Sparkles size={16} />
            {slide.eyebrow}
          </div>

          <h1
            key={activeSlide}
            className="mt-6 max-w-2xl text-4xl font-black leading-[1.08] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl"
          >
            {slide.title}
            {" "}
            <span className="block text-blue-700">{slide.accent}</span>
          </h1>
          <p key={`description-${activeSlide}`} className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
            {slide.description}
          </p>

          <form
            onSubmit={handleSearch}
            className="mt-8 flex max-w-2xl flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-blue-900/5 sm:flex-row"
          >
            <label className="flex min-w-0 flex-1 items-center gap-3 px-3">
              <Search className="shrink-0 text-slate-400" size={20} />
              <span className="sr-only">Search medicines</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search medicines or health products"
                className="h-12 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
            </label>
            <button
              type="submit"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 text-sm font-bold text-white transition hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Search <ArrowRight size={17} />
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <MapPin size={14} className="text-blue-700" />
              Choose delivery during checkout
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-blue-700" />
              Sample listings are clearly marked
            </span>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate("/doctors")}
              className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:border-blue-300 hover:text-blue-800"
            >
              Find a doctor
            </button>
            <a
              href="#services"
              className="inline-flex items-center gap-2 px-3 py-3 text-sm font-semibold text-slate-700 hover:text-blue-800"
            >
              Explore services <ArrowRight size={16} />
            </a>
          </div>
          <div className="mt-7 flex items-center gap-4">
            <div className="flex items-center gap-2" aria-label="Hero slides">
              {heroSlides.map((item, index) => (
                <button
                  key={item.eyebrow}
                  type="button"
                  aria-label={`Show slide ${index + 1}: ${item.eyebrow}`}
                  aria-pressed={activeSlide === index}
                  onClick={() => setActiveSlide(index)}
                  className={`h-2.5 rounded-full transition-all ${
                    activeSlide === index
                      ? "w-8 bg-blue-700"
                      : "w-2.5 bg-slate-300 hover:bg-slate-400"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Previous hero slide"
              onClick={() =>
                setActiveSlide(
                  (current) =>
                    (current - 1 + heroSlides.length) % heroSlides.length,
                )
              }
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 transition hover:border-blue-300 hover:text-blue-800"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              aria-label="Next hero slide"
              onClick={() =>
                setActiveSlide((current) => (current + 1) % heroSlides.length)
              }
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 transition hover:border-blue-300 hover:text-blue-800"
            >
              <ChevronRight size={18} />
            </button>
            <span className="text-xs font-medium text-slate-500">
              {activeSlide + 1} / {heroSlides.length}
            </span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-xl">
          <div className="absolute -right-3 top-8 h-28 w-28 rounded-full bg-cyan-300/60 blur-2xl" />
          <div className="absolute -bottom-4 left-3 h-32 w-32 rounded-full bg-blue-300/50 blur-2xl" />
          <div className="relative overflow-hidden rounded-4xl bg-slate-950 p-5 text-white shadow-2xl shadow-blue-950/20 sm:p-7">
            <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full border border-white/10" />
            <div className="absolute -right-8 -top-12 h-48 w-48 rounded-full border border-white/10" />

            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-200">
                  Health Saathi
                </p>
                <h2 className="mt-2 text-2xl font-bold">Your care, connected</h2>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-300 text-slate-950">
              <SlideIcon size={26} />
              </div>
            </div>

            <div className="relative mt-8 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-400/15 text-blue-200">
                  <Search size={20} />
                </div>
                <p className="mt-5 text-sm font-semibold">Find medicines</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">
                  Browse sample pharmacy listings
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-200">
                  <MapPin size={20} />
                </div>
                <p className="mt-5 text-sm font-semibold">Choose delivery</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">
                  Address or pilot station handover
                </p>
              </div>
            </div>

            <div className="relative mt-3 flex items-center gap-3 rounded-2xl bg-cyan-300 p-4 text-slate-950">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-950/10">
                <ShieldCheck size={21} />
              </div>
              <div>
                <p className="text-sm font-bold">A more informed experience</p>
                <p className="mt-0.5 text-xs text-slate-800">
                  Review your options before placing a demo request.
                </p>
              </div>
            </div>
          </div>
          <p className="relative mt-3 text-center text-xs text-slate-500">
            Prototype preview · listings and availability are sample data
          </p>
        </div>
      </div>
    </section>
  );
};

export default HomeHero;
