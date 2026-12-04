import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { coreServices, healthTools } from "../../data/homeContent";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const gradients = {
  blue: "from-indigo-500 to-blue-600",
  indigo: "from-violet-500 to-indigo-600",
  teal: "from-emerald-500 to-teal-600",
  amber: "from-amber-400 to-orange-500",
  emerald: "from-cyan-500 to-emerald-500",
  rose: "from-pink-500 to-rose-500",
};

const glows = {
  blue: "group-hover:shadow-indigo-500/20",
  indigo: "group-hover:shadow-violet-500/20",
  teal: "group-hover:shadow-emerald-500/20",
  amber: "group-hover:shadow-amber-500/20",
  emerald: "group-hover:shadow-cyan-500/20",
  rose: "group-hover:shadow-pink-500/20",
};

const ServiceHighlights = () => (
  <section id="services" className="relative bg-white py-16 sm:py-24">
    <div className="absolute inset-x-0 top-0 -z-0 h-96 bg-gradient-to-b from-indigo-50/60 to-transparent" aria-hidden="true" />
    <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <Reveal>
        <SectionHeading
          eyebrow="Our services"
          title="Everything your health needs,"
          highlight="connected."
          subtitle="From the first symptom to the medicine at your door, the nurse at home, the lab report on your phone and the ambulance on its way: every service works together."
        />
      </Reveal>

      {/* Main services */}
      <div className="mt-12 grid gap-4 sm:mt-14 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {coreServices.map(({ title, description, icon: Icon, href, label, color }, index) => (
          <Reveal key={title} delay={(index % 3) * 90}>
            <Link
              to={href}
              className={`group relative flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm transition duration-500 hover:-translate-y-2 hover:border-transparent hover:shadow-2xl sm:p-7 ${glows[color]}`}
            >
              <span className={`absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br ${gradients[color]} opacity-10 transition duration-500 group-hover:scale-[2.2] group-hover:opacity-[0.08]`} aria-hidden="true" />
              <span className={`relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${gradients[color]} text-white shadow-lg transition duration-500 group-hover:rotate-6 group-hover:scale-110`}>
                <Icon size={26} />
              </span>
              <h3 className="relative mt-5 text-lg font-bold text-slate-950 sm:mt-6">{title}</h3>
              <p className="relative mt-2 flex-1 text-sm leading-6 text-slate-600">{description}</p>
              <span className="relative mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 sm:mt-6">
                {label}
                <span className={`flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br ${gradients[color]} text-white transition duration-300 group-hover:translate-x-1 group-hover:-translate-y-0.5`}>
                  <ArrowUpRight size={15} />
                </span>
              </span>
            </Link>
          </Reveal>
        ))}
      </div>

      {/* Everyday health tools */}
      <Reveal className="mt-16 sm:mt-20">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Built into your account</p>
            <h3 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">Tools for every day of care</h3>
          </div>
          <p className="max-w-md text-sm leading-6 text-slate-600">Reminders, records, trackers and savings that keep your whole family on track between visits.</p>
        </div>
      </Reveal>

      <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {healthTools.map(({ title, description, icon: Icon, href, color }, index) => (
          <Reveal as="li" key={title} delay={(index % 3) * 70} className={index === healthTools.length - 1 && healthTools.length % 2 ? "col-span-2 md:col-span-1" : ""}>
            <Link
              to={href}
              className={`group flex h-full flex-col gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 transition duration-300 hover:-translate-y-1 hover:border-transparent hover:bg-white hover:shadow-xl sm:flex-row sm:items-start sm:gap-4 sm:p-5 ${glows[color]}`}
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradients[color]} text-white shadow-md transition duration-300 group-hover:scale-110`}>
                <Icon size={21} />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-sm font-bold text-slate-950 sm:text-base">
                  {title}
                  <ArrowUpRight size={15} className="hidden shrink-0 text-slate-400 transition group-hover:text-indigo-600 sm:block" />
                </span>
                <span className="mt-1 hidden text-sm leading-6 text-slate-600 sm:block">{description}</span>
              </span>
            </Link>
          </Reveal>
        ))}
      </ul>
    </div>
  </section>
);

export default ServiceHighlights;
