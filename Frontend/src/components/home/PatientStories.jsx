import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

// Illustrative scenarios until genuine, permission-based patient feedback is collected.
const sampleStories = [
  {
    text: "I want to compare specialist details and consultation fees before choosing where to begin.",
    author: "Care discovery",
    context: "Illustrative patient scenario",
    color: "from-indigo-500 to-blue-500",
  },
  {
    text: "It helps when medicine and delivery options are explained clearly before I place a request.",
    author: "Medicine ordering",
    context: "Illustrative patient scenario",
    color: "from-emerald-500 to-teal-500",
  },
  {
    text: "A simple way to explore healthcare services makes the first step feel less confusing.",
    author: "Everyday healthcare",
    context: "Illustrative patient scenario",
    color: "from-pink-500 to-rose-500",
  },
];

const STORY_MS = 7000;

const PatientStories = () => {
  const [activeStory, setActiveStory] = useState(0);
  const [paused, setPaused] = useState(false);
  const story = sampleStories[activeStory];

  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setTimeout(() => setActiveStory((current) => (current + 1) % sampleStories.length), STORY_MS);
    return () => window.clearTimeout(timer);
  }, [activeStory, paused]);

  const changeStory = (direction) => {
    setActiveStory((current) => (current + direction + sampleStories.length) % sampleStories.length);
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white to-indigo-50/60 py-16 sm:py-24">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:px-8">
        <Reveal>
          <SectionHeading
            align="left"
            eyebrow="Designed around people"
            title="Care should feel"
            highlight="easier to navigate."
            subtitle="We are shaping every step around the questions patients ask when they look for doctors, medicines and delivery."
          />
          <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
            <Star size={14} />
            Sample stories · not real patient reviews
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div
            className="relative"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <div className={`absolute -inset-3 rounded-[2.5rem] bg-gradient-to-br ${story.color} opacity-30 blur-2xl transition-all duration-700`} aria-hidden="true" />
            <div className="relative overflow-hidden rounded-4xl bg-slate-950 p-7 text-white shadow-2xl sm:p-10" aria-live="polite">
              <div className={`absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gradient-to-br ${story.color} opacity-40 blur-2xl transition-all duration-700`} aria-hidden="true" />
              <span className={`relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${story.color}`}>
                <Quote size={26} />
              </span>
              <p key={activeStory} className="relative mt-6 min-h-24 text-xl font-semibold leading-8 sm:text-2xl sm:leading-9 animate-fade-up">
                “{story.text}”
              </p>
              <div className="relative mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-6">
                <div>
                  <p className="font-bold">{story.author}</p>
                  <p className="mt-1 text-xs text-slate-400">{story.context}</p>
                </div>
                <div className="flex items-center gap-2">
                  {sampleStories.map((item, index) => (
                    <span key={item.author} className={`h-1.5 rounded-full transition-all duration-500 ${index === activeStory ? "w-8 bg-white" : "w-1.5 bg-white/30"}`} aria-hidden="true" />
                  ))}
                  <button
                    type="button"
                    aria-label="Previous sample story"
                    onClick={() => changeStory(-1)}
                    className="ml-2 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white/10"
                  >
                    <ChevronLeft size={19} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next sample story"
                    onClick={() => changeStory(1)}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white/10"
                  >
                    <ChevronRight size={19} />
                  </button>
                </div>
              </div>
              <p className="relative mt-4 text-[11px] leading-5 text-slate-400">
                Placeholder content only. Replace with genuine, permission-based feedback before launch.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
};

export default PatientStories;
