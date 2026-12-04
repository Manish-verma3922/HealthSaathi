import { Link } from "react-router-dom";
import {
  Activity,
  AlarmClock,
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  Languages,
  Syringe,
  Users,
  Wallet,
  Bike,
  Bot,
  FlaskConical,
  HeartHandshake,
  HeartPulse,
  Link2,
  Lock,
  Pill,
  ShieldCheck,
  Siren,
  Sparkles,
  Stethoscope,
  Target,
  Telescope,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Reveal from "../components/home/Reveal";
import doctorPhoto from "../assets/about/doctor.webp";
import digitalDoctorPhoto from "../assets/about/digital-doctor.webp";
import consultationPhoto from "../assets/about/consultation.webp";
import patientsPhoto from "../assets/about/patients.webp";
import doctorsPhoto from "../assets/about/doctors.webp";
import pharmacyPhoto from "../assets/about/pharmacy.webp";
import labPhoto from "../assets/about/lab.webp";
import ambulancePhoto from "../assets/about/ambulance.webp";
import deliveryPhoto from "../assets/about/delivery.webp";
import hospitalPhoto from "../assets/about/hospital.webp";

// Photos: Unsplash (free to use under the Unsplash License).
const ecosystem = [
  {
    title: "Patients",
    icon: HeartPulse,
    photo: patientsPhoto,
    alt: "A caring hand holding a patient's hand",
    text: "Find doctors, order medicines, book lab tests and call an ambulance, for yourself and your family, from one account.",
  },
  {
    title: "Doctors",
    icon: Stethoscope,
    photo: doctorsPhoto,
    alt: "A doctor checking a patient's blood pressure",
    text: "Verified doctors offer clinic and video consultations, see the health details patients share and write e-prescriptions.",
  },
  {
    title: "Medical stores",
    icon: Pill,
    photo: pharmacyPhoto,
    alt: "Shelves inside a modern pharmacy",
    text: "Licensed pharmacies receive orders from nearby patients, check prescriptions and manage their stock online.",
  },
  {
    title: "Diagnostic labs",
    icon: FlaskConical,
    photo: labPhoto,
    alt: "A technician working in a diagnostic laboratory",
    text: "Labs take bookings for home sample collection or lab visits and send pathologist-verified reports straight to patients.",
  },
  {
    title: "Ambulances",
    icon: Siren,
    photo: ambulancePhoto,
    alt: "An ambulance with its lights on, driving through the city",
    text: "Verified private ambulances get the nearest requests. Families follow the trip live with a link, at a fixed fare.",
  },
  {
    title: "Delivery partners",
    icon: Bike,
    photo: deliveryPhoto,
    alt: "Medicines, a pill box and a stethoscope laid out together",
    text: "Riders deliver medicines from the store to the doorstep, and customers track them live until the parcel arrives.",
  },
];

const services = [
  [Stethoscope, "Doctors"],
  [Pill, "Medicines"],
  [FlaskConical, "Lab tests"],
  [HeartHandshake, "Home care"],
  [Siren, "Ambulance"],
  [AlarmClock, "Reminders"],
  [Bot, "AI assistant"],
  [Wallet, "Wallet"],
];

// Everyday tools that keep care going between visits.
const dailyCare = [
  { icon: HeartHandshake, title: "Nursing & physiotherapy at home", text: "Nurse visits, injections, wound dressing, physiotherapy, elder care and newborn care at your address.", to: "/home-care" },
  { icon: AlarmClock, title: "Medicine reminders", text: "A notification for every dose, and a nudge to reorder before the strip runs out.", to: "/reminders" },
  { icon: Activity, title: "BP & sugar tracker", text: "Note readings at home and see the trend. Your doctor sees it during the consultation.", to: "/vitals" },
  { icon: Syringe, title: "Child vaccinations", text: "The full schedule for each child, with reminders before every due date.", to: "/vaccinations" },
  { icon: ClipboardList, title: "Health records", text: "Prescriptions, reports, allergies and blood group kept safe in one place.", to: "/health-records" },
  { icon: Users, title: "Family profiles", text: "Book doctors, tests and medicines for parents and children from one account.", to: "/family" },
  { icon: Bot, title: "AI health assistant", text: "Describe symptoms in Hindi or English and learn what to do next.", to: "/ai-assistant" },
  { icon: Wallet, title: "Wallet, offers & referrals", text: "Pay from your wallet, apply offer coupons and earn credit for referring friends.", to: "/wallet" },
];

const values = [
  { icon: Link2, title: "Connected", text: "Doctors, pharmacies, labs, ambulances and delivery partners work together, so your care does not stop at one step." },
  { icon: Sparkles, title: "Simple", text: "Healthcare is stressful enough. Every screen should be clear, quick and easy for anyone in the family to use." },
  { icon: Lock, title: "Private & secure", text: "Your health information is shared only with the people serving you, and only with your consent." },
  { icon: BadgeCheck, title: "Verified partners", text: "We check licences, registrations and vehicle papers before any partner can serve patients." },
];

const steps = [
  ["Create your account", "Sign up as a patient or as a partner: doctor, pharmacy, lab, ambulance or delivery partner."],
  ["Tell us where you are", "We show doctors, stores, labs and ambulances that serve your area."],
  ["Book what you need", "Consult a doctor, order medicines, book a test, a nurse visit or an ambulance in a few taps."],
  ["Stay on track", "Follow orders and ambulances live, get dose reminders and keep every report in one place."],
];

const Photo = ({ src, alt, className = "", eager = false }) => (
  <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" className={`h-full w-full object-cover ${className}`} />
);

const About = () => (
  <div className="min-h-screen bg-slate-50">
    <Navbar />

    <main className="overflow-hidden">
      {/* HERO */}
      <section className="relative isolate bg-slate-950 text-white">
        <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
        <div className="absolute -left-32 -top-32 -z-10 h-96 w-96 rounded-full bg-blue-600/30 blur-3xl animate-blob" aria-hidden="true" />
        <div className="absolute -bottom-32 right-0 -z-10 h-96 w-96 rounded-full bg-cyan-500/20 blur-3xl animate-blob [animation-delay:-6s]" aria-hidden="true" />

        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:px-8 lg:py-28">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-blue-500/10 px-4 py-2 text-sm font-medium text-blue-200">
              <HeartHandshake size={16} /> About Health Saathi
            </p>
            <h1 className="mt-7 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">
              Your saathi for
              <span className="block bg-gradient-to-r from-blue-400 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
                every step of care.
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-300">
              Health Saathi brings doctors, medicines, lab tests, nursing at home, ambulances and everyday health tools
              together in one simple platform, so getting care for yourself or your family feels a little less hard.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-500">
                Join Health Saathi <ArrowRight size={18} />
              </Link>
              <Link to="/partners" className="rounded-xl border border-white/20 px-6 py-3 font-semibold text-white transition hover:bg-white/10">
                Become a partner
              </Link>
            </div>
            <ul className="mt-12 grid max-w-xl grid-cols-4 gap-2.5 sm:gap-3" aria-label="Services">
              {services.map(([Icon, label]) => (
                <li key={label} className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-2 py-3 text-center text-xs font-semibold text-slate-200 backdrop-blur">
                  <Icon size={20} className="text-cyan-300" />
                  {label}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto h-[26rem] w-full max-w-md sm:h-[30rem]">
            <div className="absolute inset-y-0 right-0 w-[78%] overflow-hidden rounded-[2rem] border border-white/10 shadow-2xl shadow-blue-950/50 animate-float-slow">
              <Photo eager src={doctorPhoto} alt="A smiling doctor with a stethoscope" />
            </div>
            <div className="absolute bottom-6 left-0 h-44 w-40 overflow-hidden rounded-3xl border-4 border-slate-950 shadow-2xl animate-float sm:h-52 sm:w-48">
              <Photo eager src={digitalDoctorPhoto} alt="A doctor using a smartphone" />
            </div>
            <div className="absolute left-2 top-8 flex items-center gap-3 rounded-2xl border border-white/15 bg-slate-900/80 px-4 py-3 shadow-xl backdrop-blur-xl animate-float [animation-delay:-3s]">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-300"><ShieldCheck size={20} /></span>
              <span className="text-sm">
                <span className="block font-bold">Verified partners</span>
                <span className="text-xs text-slate-400">Licences checked</span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* OUR STORY */}
      <section className="bg-white py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <Reveal className="relative">
            <div className="aspect-[4/3] overflow-hidden rounded-[2rem] shadow-xl">
              <Photo eager src={consultationPhoto} alt="A doctor talking with a patient during a consultation" />
            </div>
            <div className="absolute -bottom-6 right-6 max-w-xs rounded-2xl bg-white p-5 shadow-xl ring-1 ring-slate-200">
              <p className="text-sm font-semibold text-slate-900">“One app for the doctor, the medicine, the test and the ride to hospital.”</p>
              <p className="mt-2 text-xs text-slate-500">The idea behind Health Saathi</p>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">Our story</p>
            <h2 className="mt-4 text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">Healthcare is more than a single appointment.</h2>
            <div className="mt-6 space-y-5 text-lg leading-8 text-slate-600">
              <p>
                One illness can mean a doctor's visit, a prescription, medicines from a store, a blood test and
                sometimes an ambulance. Each step usually means a different phone call, a different shop, a different queue.
              </p>
              <p>
                Health Saathi started with a simple question:{" "}
                <span className="font-semibold text-slate-900">what if all of these could work together in one place?</span>
              </p>
              <p>
                Today patients book doctors, order medicines, schedule home sample collection, get a nurse or
                physiotherapist at home and call verified ambulances. Reminders, BP and sugar readings, vaccine dates,
                reports and prescriptions stay together for the next time they need care.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* MISSION & VISION */}
      <section className="relative isolate py-24 text-white">
        <img src={hospitalPhoto} alt="" aria-hidden="true" decoding="async" className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-blue-950/90 via-blue-900/75 to-cyan-900/65" aria-hidden="true" />
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <Reveal className="rounded-[2rem] border border-white/15 bg-white/10 p-8 backdrop-blur-md sm:p-12">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15"><Target size={28} /></span>
            <p className="mt-8 text-sm font-bold uppercase tracking-[0.25em] text-blue-200">Our mission</p>
            <h2 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">Make good healthcare easy to reach.</h2>
            <p className="mt-5 leading-8 text-blue-100">
              We want every family, in big cities and small towns, to find trusted doctors, genuine medicines,
              reliable tests and emergency help quickly, without running from place to place.
            </p>
          </Reveal>
          <Reveal delay={120} className="rounded-[2rem] border border-white/15 bg-white/10 p-8 backdrop-blur-md sm:p-12">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15"><Telescope size={28} /></span>
            <p className="mt-8 text-sm font-bold uppercase tracking-[0.25em] text-cyan-200">Our vision</p>
            <h2 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">One connected network for care.</h2>
            <p className="mt-5 leading-8 text-blue-100">
              A network where patients, doctors, pharmacies, labs, ambulances and delivery partners are linked, so
              care moves as fast as the patient needs it, and every partner is verified and accountable.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ECOSYSTEM */}
      <section className="bg-white py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="max-w-3xl">
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">The Health Saathi network</p>
            <h2 className="mt-4 text-4xl font-bold text-slate-900 sm:text-5xl">Six partners. One journey of care.</h2>
            <p className="mt-5 text-lg leading-8 text-slate-600">
              Each partner has its own role and its own dashboard, and all of them are connected around the patient.
            </p>
          </Reveal>
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {ecosystem.map(({ title, icon: Icon, photo, alt, text }, index) => (
              <Reveal key={title} delay={(index % 3) * 100} as="article" className="group overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 transition duration-300 hover:-translate-y-1 hover:shadow-xl">
                <div className="relative h-48 overflow-hidden">
                  <Photo src={photo} alt={alt} className="transition duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/10 to-transparent" aria-hidden="true" />
                  <span className="absolute bottom-4 left-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-blue-700 shadow-lg"><Icon size={22} /></span>
                </div>
                <div className="p-6">
                  <h3 className="text-xl font-bold text-slate-900">{title}</h3>
                  <p className="mt-2 text-sm leading-7 text-slate-600">{text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* EVERYDAY CARE */}
      <section className="bg-slate-50 py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <Reveal className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">Care between visits</p>
              <h2 className="mt-4 text-4xl font-bold text-slate-900 sm:text-5xl">Health is a daily thing.</h2>
              <p className="mt-5 text-lg leading-8 text-slate-600">
                Most care happens at home, not in the clinic. These tools come with every patient account.
              </p>
            </Reveal>
            <Reveal delay={100}>
              <p className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700">
                <Languages size={16} className="text-blue-600" /> Use the website in Hindi and other Indian languages
              </p>
            </Reveal>
          </div>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {dailyCare.map(({ icon: Icon, title, text, to }, index) => (
              <Reveal as="li" key={title} delay={(index % 4) * 80}>
                <Link to={to} className="group flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow-lg shadow-blue-500/20 transition group-hover:scale-110">
                    <Icon size={22} />
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{text}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue-700">
                    Open <ArrowRight size={15} className="transition group-hover:translate-x-1" />
                  </span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="relative isolate bg-slate-950 py-24">
        <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-400">How it works</p>
            <h2 className="mt-4 text-4xl font-bold text-white sm:text-5xl">Simple by design.</h2>
            <p className="mt-5 text-lg leading-8 text-slate-400">Technology should make care simpler, not more complicated.</p>
          </Reveal>
          <ol className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {steps.map(([title, text], index) => (
              <Reveal key={title} delay={index * 100} as="li" className="relative rounded-3xl border border-slate-800 bg-slate-900/80 p-7">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 text-lg font-black text-white shadow-lg shadow-blue-500/30">
                  {index + 1}
                </span>
                <h3 className="mt-6 text-xl font-bold text-white">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-400">{text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* VALUES */}
      <section className="bg-white py-24">
        <div className="mx-auto grid max-w-7xl gap-14 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
          <Reveal>
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-600">What we believe</p>
            <h2 className="mt-4 text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">Technology should serve people.</h2>
            <p className="mt-6 leading-8 text-slate-600">
              Every feature we build has one test: does it make care easier to understand, easier to reach and safer for
              the people who depend on it?
            </p>
            <p className="mt-6 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm leading-6 text-red-900">
              In a medical emergency, always call <a href="tel:108" className="font-bold underline">108</a> or{" "}
              <a href="tel:112" className="font-bold underline">112</a> first.
            </p>
          </Reveal>
          <div className="grid gap-5 sm:grid-cols-2">
            {values.map(({ icon: Icon, title, text }, index) => (
              <Reveal key={title} delay={index * 80} className="rounded-3xl border border-slate-200 p-7 transition hover:border-blue-200 hover:shadow-lg">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><Icon size={22} /></span>
                <h3 className="mt-6 text-xl font-bold text-slate-900">{title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600">{text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="bg-slate-50 py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <Reveal className="relative isolate grid overflow-hidden rounded-[2rem] bg-slate-950 lg:grid-cols-2">
            <div className="absolute left-1/4 top-0 -z-10 h-64 w-64 rounded-full bg-blue-600/30 blur-3xl" aria-hidden="true" />
            <div className="px-7 py-14 sm:px-12 sm:py-16">
              <p className="text-sm font-bold uppercase tracking-[0.25em] text-blue-400">Welcome to Health Saathi</p>
              <h2 className="mt-5 text-3xl font-bold text-white sm:text-4xl">A smarter way to connect with healthcare.</h2>
              <p className="mt-5 leading-7 text-slate-400">
                Whether you need care or provide it, as a patient, doctor, pharmacy, lab, ambulance or delivery
                partner, there is a place for you here.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/register" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-500">
                  Join Health Saathi <ArrowRight size={18} />
                </Link>
                <Link to="/contact" className="rounded-xl border border-slate-700 px-6 py-3 text-center font-semibold text-slate-200 transition hover:bg-slate-900">
                  Talk to us
                </Link>
              </div>
            </div>
            <div className="relative hidden min-h-[20rem] lg:block">
              <Photo src={consultationPhoto} alt="" />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/30 to-transparent" aria-hidden="true" />
            </div>
          </Reveal>
        </div>
      </section>

      <p className="bg-slate-50 pb-8 text-center text-xs text-slate-400">Photos: Unsplash</p>
    </main>
  </div>
);

export default About;
