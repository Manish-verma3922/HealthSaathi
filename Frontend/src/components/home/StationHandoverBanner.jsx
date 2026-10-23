import { ArrowRight, MapPin, TrainFront } from "lucide-react";
import { Link } from "react-router-dom";

const StationHandoverBanner = () => (
  <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
    <div className="relative overflow-hidden rounded-[2rem] bg-slate-950 px-6 py-8 text-white sm:px-10 sm:py-10 lg:flex lg:items-center lg:justify-between lg:gap-10">
      <div
        className="absolute -right-10 -top-24 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative max-w-2xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-300/10 px-3 py-1.5 text-xs font-semibold text-cyan-100">
          <TrainFront size={15} />
          Station handover · prototype
        </span>
        <h2 className="mt-4 text-2xl font-bold sm:text-3xl">
          Travelling? Choose a station handover at checkout.
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          The demo includes Gorakhpur Junction and Lucknow Charbagh. Add
          medicines to your cart, then select railway station handover and enter
          your train details.
        </p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium text-slate-200">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2">
            <MapPin size={14} /> Gorakhpur Junction
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-2">
            <MapPin size={14} /> Lucknow Charbagh
          </span>
        </div>
        <p className="mt-4 max-w-xl text-xs leading-5 text-slate-400">
          Sample workflow only: no live train status, pharmacy fulfilment, or
          railway permission is connected. Handover is not available inside
          train coaches.
        </p>
      </div>
      <Link
        to="/medicines"
        className="relative mt-7 inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 lg:mt-0"
      >
        Browse medicines <ArrowRight size={17} />
      </Link>
    </div>
  </section>
);

export default StationHandoverBanner;
