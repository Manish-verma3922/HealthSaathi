import { ArrowRight, FileText, Search, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { howItWorksSteps } from "../../data/homeContent";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const icons = [Search, FileText, Truck];

const HowItWorks = () => (
  <section className="relative isolate overflow-hidden bg-slate-950 py-20 text-white sm:py-28">
    <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
    <div className="absolute -left-40 top-0 -z-10 h-[30rem] w-[30rem] rounded-full bg-indigo-600/30 blur-3xl animate-blob" aria-hidden="true" />
    <div className="absolute -right-40 bottom-0 -z-10 h-[30rem] w-[30rem] rounded-full bg-emerald-500/20 blur-3xl animate-blob [animation-delay:-6s]" aria-hidden="true" />

    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <Reveal>
        <SectionHeading
          dark
          eyebrow="How it works"
          title="From consultation to medicine"
          highlight="in three steps."
          subtitle="No phone queues and no lost paper prescriptions. Everything from your visit stays in your health record."
        />
      </Reveal>

      <ol className="relative mt-16 grid gap-6 lg:grid-cols-3">
        {/* The line that joins the steps on wide screens */}
        <span className="absolute left-[16%] right-[16%] top-10 hidden h-px bg-gradient-to-r from-indigo-400/0 via-cyan-300/60 to-emerald-400/0 lg:block" aria-hidden="true" />
        {howItWorksSteps.map((step, index) => {
          const Icon = icons[index];
          return (
            <Reveal as="li" key={step.number} delay={index * 150} className="relative text-center">
              <span className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-400 shadow-xl shadow-indigo-900/40">
                <Icon size={32} />
                <span className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white text-xs font-black text-slate-950">{step.number}</span>
              </span>
              <div className="mt-6 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur transition hover:bg-white/10">
                <h3 className="text-lg font-bold">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-300">{step.description}</p>
              </div>
            </Reveal>
          );
        })}
      </ol>

      <Reveal className="mt-14 text-center">
        <Link to="/doctors" className="group inline-flex items-center gap-2 rounded-2xl bg-white px-7 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:-translate-y-0.5">
          Find a doctor now <ArrowRight size={17} className="transition group-hover:translate-x-1" />
        </Link>
      </Reveal>
    </div>
  </section>
);

export default HowItWorks;
