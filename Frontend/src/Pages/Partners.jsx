import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bike,
  CalendarCheck,
  ClipboardCheck,
  FileText,
  FlaskConical,
  HeartHandshake,
  Siren,
  Handshake,
  MapPin,
  Store,
  Stethoscope,
  UserPlus,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Reveal from "../components/home/Reveal";
import SectionHeading from "../components/home/SectionHeading";

const partnerTypes = [
  {
    role: "doctor",
    joinLabel: "Join as doctor",
    title: "Doctors",
    icon: Stethoscope,
    color: "from-indigo-500 to-blue-600",
    points: [
      [CalendarCheck, "Patients book your real consulting hours — no phone queues"],
      [FileText, "Video, chat and e-prescriptions with your registration number"],
      [Wallet, "Online fees collected for you; earnings and payouts in one place"],
    ],
    needs: "Medical registration number (NMC / State council), qualification",
  },
  {
    role: "medical_store",
    joinLabel: "Join as pharmacy",
    title: "Pharmacies",
    icon: Store,
    color: "from-emerald-500 to-teal-600",
    points: [
      [MapPin, "Receive orders from customers near your store"],
      [ClipboardCheck, "Review prescriptions and manage stock from your dashboard"],
      [Bike, "We assign a delivery partner as soon as you accept"],
    ],
    needs: "Drug licence number, GST number (if registered), store address",
  },
  {
    role: "delivery_boy",
    joinLabel: "Join as delivery partner",
    title: "Delivery partners",
    icon: Bike,
    color: "from-amber-400 to-orange-500",
    points: [
      [MapPin, "Orders offered near your current location"],
      [BarChart3, "Fixed pay for every completed delivery"],
      [Wallet, "See your earnings and payouts anytime"],
    ],
    needs: "Driving licence, vehicle number, smartphone with GPS",
  },
  {
    role: "lab_partner",
    joinLabel: "Join as diagnostic lab",
    title: "Diagnostic labs",
    icon: FlaskConical,
    color: "from-violet-500 to-purple-600",
    points: [
      [CalendarCheck, "Patients book your slots for home collection or lab visits"],
      [FileText, "Upload pathologist-verified reports straight to the patient"],
      [Wallet, "Set your own prices; earnings and payouts in one place"],
    ],
    needs: "Lab registration number, pathologist's name, NABL certificate (if any)",
  },
  {
    role: "ambulance_provider",
    joinLabel: "Join as ambulance provider",
    title: "Ambulance providers",
    icon: Siren,
    color: "from-red-500 to-rose-600",
    points: [
      [MapPin, "Nearest requests come to you, with live navigation"],
      [BadgeCheck, "Verified badge for your ambulance and driver"],
      [Wallet, "Fixed fares, paid in cash or online"],
    ],
    needs: "RC, insurance and fitness of each ambulance; driver's licence, police verification and photo",
  },
  {
    role: "home_care_provider",
    joinLabel: "Join as home care partner",
    title: "Nurses & home care",
    icon: HeartHandshake,
    color: "from-pink-500 to-rose-600",
    points: [
      [MapPin, "Home nursing, physiotherapy and elder care visits near you"],
      [CalendarCheck, "Every visit with the patient's address, time and phone"],
      [Wallet, "Patients pay you after the visit; track earnings in one place"],
    ],
    needs: "Nursing / physiotherapy council certificate or agency registration, qualification",
  },
];

const steps = [
  [UserPlus, "Create your account", "Choose your role and fill in your details."],
  [BadgeCheck, "Get verified", "Our team checks your registration or licence, usually in 1–2 working days."],
  [Handshake, "Start earning", "Go live, receive patients or orders, and get paid regularly."],
];

const Partners = () => (
  <div className="min-h-screen bg-slate-50">
    <Navbar />

    <section className="relative isolate overflow-hidden bg-slate-950 text-white">
      <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-indigo-600/50 via-blue-700/30 to-emerald-500/25" aria-hidden="true" />
      <div className="absolute -left-24 -top-24 -z-10 h-96 w-96 rounded-full bg-indigo-500/40 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -right-24 bottom-0 -z-10 h-96 w-96 rounded-full bg-emerald-400/25 blur-3xl animate-blob [animation-delay:-6s]" aria-hidden="true" />
      <div className="mx-auto max-w-5xl px-4 py-20 text-center sm:px-6 lg:px-8">
        <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold animate-fade-up">
          <Handshake size={14} className="text-cyan-300" /> Partner with Health Saathi
        </p>
        <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl animate-fade-up [animation-delay:80ms]">
          Grow with a healthcare network <span className="text-gradient-light">built for your city.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-300 animate-fade-up [animation-delay:160ms]">
          Doctors, pharmacies, labs, ambulances, nurses and delivery partners use one simple dashboard for their work and earnings.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3 animate-fade-up [animation-delay:240ms]">
          <Link to="/register" className="group inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:-translate-y-0.5">
            Join now <ArrowRight size={17} className="transition group-hover:translate-x-1" />
          </Link>
          <Link to="/contact" className="rounded-2xl border border-white/20 px-6 py-3.5 text-sm font-semibold transition hover:bg-white/10">Talk to us</Link>
        </div>
      </div>
    </section>

    <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
      <Reveal>
        <SectionHeading eyebrow="Who can join" title="Six ways to" highlight="partner with us" />
      </Reveal>
      <div className="mt-12 grid gap-6 lg:grid-cols-3">
        {partnerTypes.map(({ role, title, joinLabel, icon: Icon, color, points, needs }, index) => (
          <Reveal key={role} delay={index * 100}>
            <article className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-7 shadow-sm transition duration-500 hover:-translate-y-2 hover:shadow-2xl">
              <span className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${color} text-white shadow-lg`}><Icon size={26} /></span>
              <h2 className="mt-5 text-xl font-extrabold text-slate-950">{title}</h2>
              <ul className="mt-4 flex-1 space-y-3">
                {points.map(([PointIcon, point]) => (
                  <li key={point} className="flex gap-3 text-sm leading-6 text-slate-600">
                    <PointIcon size={18} className="mt-0.5 shrink-0 text-indigo-500" /> {point}
                  </li>
                ))}
              </ul>
              <p className="mt-5 rounded-2xl bg-slate-50 p-3 text-xs leading-5 text-slate-600"><strong className="text-slate-800">You'll need:</strong> {needs}</p>
              <Link to={`/register?role=${role}`} className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white">
                {joinLabel} <ArrowRight size={16} />
              </Link>
            </article>
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-20">
        <SectionHeading eyebrow="How it works" title="Live in" highlight="three steps" />
      </Reveal>
      <ol className="mt-10 grid gap-5 md:grid-cols-3">
        {steps.map(([Icon, title, text], index) => (
          <Reveal as="li" key={title} delay={index * 120} className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-400 text-white shadow-lg"><Icon size={24} /></span>
            <p className="mt-4 text-xs font-black tracking-widest text-indigo-600">STEP {index + 1}</p>
            <h3 className="mt-1 text-lg font-bold text-slate-950">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
          </Reveal>
        ))}
      </ol>
    </main>
  </div>
);

export default Partners;
