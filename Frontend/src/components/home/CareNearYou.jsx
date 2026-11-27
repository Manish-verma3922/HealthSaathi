import { ArrowRight, BadgeCheck, CheckCircle2, FlaskConical, Phone, Siren } from "lucide-react";
import { Link } from "react-router-dom";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import labPhoto from "../../assets/about/lab.webp";
import ambulancePhoto from "../../assets/about/ambulance.webp";

const lab = [
  "Compare prices across verified labs",
  "Home sample collection in your time slot",
  "Fasting and preparation tips for every test",
  "Pathologist-verified PDF reports, shared with your doctor if you choose",
];

const ambulance = [
  "One-tap SOS sends the nearest verified ambulance",
  "Live map and arrival time, with a link for your family",
  "Number plate, driver and fixed fare shown before it arrives",
  "4-digit pickup code so the right crew meets the right patient",
];

const Card = ({ photo, alt, icon: Icon, tone, eyebrow, title, points, children }) => (
  <article className="group flex h-full flex-col overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm transition duration-500 hover:-translate-y-1 hover:shadow-2xl">
    <div className="relative h-60 overflow-hidden sm:h-72">
      <img src={photo} alt={alt} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" aria-hidden="true" />
      <div className="absolute bottom-5 left-5 flex items-center gap-3 text-white">
        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tone} shadow-lg`}><Icon size={24} /></span>
        <span>
          <span className="block text-xs font-bold uppercase tracking-[0.18em] text-white/75">{eyebrow}</span>
          <span className="block text-2xl font-extrabold">{title}</span>
        </span>
      </div>
    </div>
    <div className="flex flex-1 flex-col p-6 sm:p-8">
      <ul className="space-y-3">
        {points.map((point) => (
          <li key={point} className="flex items-start gap-3 text-sm leading-6 text-slate-700">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" /> {point}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-7">{children}</div>
    </div>
  </article>
);

// Lab tests and ambulances: the two newest services, side by side with photos.
const CareNearYou = () => (
  <section className="relative bg-slate-50 py-16 sm:py-24">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <Reveal>
        <SectionHeading
          eyebrow="New on Health Saathi"
          title="Tests at home. Help on the way."
          highlight="Both verified."
          subtitle="Book lab tests with home sample collection, and call a verified ambulance your family can follow live."
        />
      </Reveal>
      <div className="mt-14 grid gap-6 lg:grid-cols-2">
        <Reveal>
          <Card photo={labPhoto} alt="Testing machines in a diagnostic laboratory" icon={FlaskConical} tone="bg-violet-600" eyebrow="Lab tests" title="Book a test" points={lab}>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/lab-tests" className="group/link inline-flex items-center gap-2 rounded-2xl bg-violet-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-violet-800">
                Browse lab tests <ArrowRight size={17} className="transition group-hover/link:translate-x-1" />
              </Link>
              <Link to="/lab-tests?type=package" className="text-sm font-semibold text-violet-700 hover:text-violet-900">See health packages</Link>
            </div>
          </Card>
        </Reveal>
        <Reveal delay={120}>
          <Card photo={ambulancePhoto} alt="An ambulance with its lights on, driving through the city" icon={Siren} tone="bg-red-600" eyebrow="Ambulance" title="Call an ambulance" points={ambulance}>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/ambulance" className="group/link inline-flex items-center gap-2 rounded-2xl bg-red-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-red-700">
                Book an ambulance <ArrowRight size={17} className="transition group-hover/link:translate-x-1" />
              </Link>
              <a href="tel:108" className="inline-flex items-center gap-1.5 rounded-2xl border border-red-200 px-4 py-3 text-sm font-bold text-red-700 hover:bg-red-50">
                <Phone size={15} /> 108
              </a>
              <a href="tel:112" className="inline-flex items-center gap-1.5 rounded-2xl border border-red-200 px-4 py-3 text-sm font-bold text-red-700 hover:bg-red-50">
                <Phone size={15} /> 112
              </a>
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-500">
              <BadgeCheck size={14} className="mt-0.5 shrink-0" /> In a life-threatening emergency, call 108 or 112 first.
            </p>
          </Card>
        </Reveal>
      </div>
    </div>
  </section>
);

export default CareNearYou;
