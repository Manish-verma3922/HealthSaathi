import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { specialties } from "../../data/homeContent";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

const tints = [
  "from-indigo-500 to-blue-500",
  "from-pink-500 to-rose-500",
  "from-red-500 to-orange-500",
  "from-amber-400 to-yellow-500",
  "from-emerald-500 to-teal-500",
  "from-violet-500 to-purple-500",
  "from-cyan-500 to-sky-500",
  "from-fuchsia-500 to-pink-500",
];

// Common specialties as shortcuts into the doctor directory.
const Specialties = () => (
  <section className="relative overflow-hidden bg-slate-50 py-16 sm:py-24">
    <div className="absolute -left-20 top-20 h-72 w-72 rounded-full bg-indigo-200/40 blur-3xl animate-blob" aria-hidden="true" />
    <div className="absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-cyan-200/40 blur-3xl animate-blob [animation-delay:-7s]" aria-hidden="true" />
    <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <Reveal className="flex flex-wrap items-end justify-between gap-6">
        <SectionHeading align="left" eyebrow="Consult by specialty" title="Which doctor" highlight="do you need?" />
        <Link to="/doctors" className="group inline-flex items-center gap-2 rounded-full bg-slate-950 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700">
          All doctors <ArrowRight size={16} className="transition group-hover:translate-x-1" />
        </Link>
      </Reveal>
      <ul className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {specialties.map(({ name, icon: Icon, hint }, index) => (
          <Reveal as="li" key={name} delay={index * 60}>
            <Link
              to={`/doctors?search=${encodeURIComponent(name)}`}
              className="group flex h-full flex-col items-center rounded-3xl border border-white bg-white/80 p-5 text-center shadow-sm backdrop-blur transition duration-300 hover:-translate-y-1.5 hover:shadow-xl"
            >
              <span className={`flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br ${tints[index % tints.length]} text-white shadow-lg transition duration-500 group-hover:scale-110 group-hover:rotate-[8deg]`}>
                <Icon size={28} />
              </span>
              <span className="mt-4 block text-sm font-bold text-slate-950">{name}</span>
              <span className="mt-1 block text-xs text-slate-500">{hint}</span>
            </Link>
          </Reveal>
        ))}
      </ul>
    </div>
  </section>
);

export default Specialties;
