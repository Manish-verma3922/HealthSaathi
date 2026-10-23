import { useState } from "react";
import { ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";

const sampleStories = [
  {
    text: "I want to compare specialist details and consultation fees before choosing where to begin.",
    author: "Care discovery",
    context: "Illustrative patient scenario",
  },
  {
    text: "It helps when medicine and delivery options are explained clearly before I place a request.",
    author: "Medicine ordering",
    context: "Illustrative patient scenario",
  },
  {
    text: "A simple way to explore healthcare services makes the first step feel less confusing.",
    author: "Everyday healthcare",
    context: "Illustrative patient scenario",
  },
];

const PatientStories = () => {
  const [activeStory, setActiveStory] = useState(0);
  const story = sampleStories[activeStory];

  const changeStory = (direction) => {
    setActiveStory(
      (current) =>
        (current + direction + sampleStories.length) % sampleStories.length,
    );
  };

  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
            Designed around people
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Care should feel easier to navigate.
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            We are shaping the experience around the questions patients have
            when they look for doctors, medicines and delivery.
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
            <Star size={14} />
            Sample stories · not real patient reviews
          </div>
        </div>

        <div
          className="relative rounded-[2rem] bg-slate-950 p-6 text-white shadow-xl sm:p-9"
          aria-live="polite"
        >
          <Quote className="text-cyan-300" size={34} />
          <p className="mt-5 min-h-24 text-xl font-semibold leading-8 sm:text-2xl">
            “{story.text}”
          </p>
          <div className="mt-7 flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-5">
            <div>
              <p className="font-bold">{story.author}</p>
              <p className="mt-1 text-xs text-slate-400">{story.context}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Previous sample story"
                onClick={() => changeStory(-1)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white transition hover:bg-white/10"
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
          <p className="mt-4 text-[11px] leading-5 text-slate-400">
            Placeholder content only. Replace with genuine, permission-based
            feedback before launch.
          </p>
        </div>
      </div>
    </section>
  );
};

export default PatientStories;
