import { ArrowRight, Bike, FlaskConical, HeartHandshake, Siren, Stethoscope, Store } from "lucide-react";
import { Link } from "react-router-dom";
import Reveal from "./Reveal";

const partners = [
  { title: "Doctors", text: "Consult online and at your clinic, issue e-prescriptions and track earnings.", icon: Stethoscope },
  { title: "Pharmacies", text: "Receive nearby orders, manage stock and get paid for every delivery.", icon: Store },
  { title: "Diagnostic labs", text: "Set your test prices, take home-collection bookings and upload verified reports.", icon: FlaskConical },
  { title: "Ambulance providers", text: "Get the nearest requests for your verified ambulances, at fixed fares.", icon: Siren },
  { title: "Delivery partners", text: "Pick up orders near you and earn for every completed delivery.", icon: Bike },
  { title: "Nurses & home care", text: "Take home nursing, physiotherapy and elder care visits near you.", icon: HeartHandshake },
];

// Invites doctors, pharmacies, labs, ambulance providers, riders and home care partners to join.
const PartnerCta = () => (
  <section className="bg-white pb-16 sm:pb-24">
    <Reveal className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="relative isolate overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-indigo-700 via-blue-700 to-cyan-600 bg-[length:200%_200%] p-8 text-white shadow-2xl shadow-indigo-900/20 animate-gradient sm:p-14">
        <div className="absolute inset-0 -z-10 bg-grid-dark opacity-60" aria-hidden="true" />
        <div className="absolute -right-20 -top-20 -z-10 h-80 w-80 rounded-full bg-pink-400/30 blur-3xl animate-blob" aria-hidden="true" />
        <div className="absolute -bottom-24 left-10 -z-10 h-80 w-80 rounded-full bg-emerald-400/25 blur-3xl animate-blob [animation-delay:-6s]" aria-hidden="true" />
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="inline-flex rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-cyan-100 ring-1 ring-white/20">Partner with Health Saathi</p>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">Grow your practice, pharmacy, lab, ambulance or home care service with us</h2>
            <p className="mt-5 text-base leading-7 text-blue-100">
              Transparent commission, regular payouts and one dashboard for appointments, orders, bookings, trips and earnings.
            </p>
            <Link to="/partners" className="group mt-8 inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-bold text-indigo-800 shadow-lg transition hover:-translate-y-0.5">
              Join as a partner <ArrowRight size={17} className="transition group-hover:translate-x-1" />
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {partners.map(({ title, text, icon: Icon }, index) => (
              <li
                key={title}
                className="flex gap-4 rounded-3xl bg-white/10 p-4 ring-1 ring-white/20 backdrop-blur transition duration-300 hover:translate-x-2 hover:bg-white/15 animate-float-slow"
                style={{ animationDelay: `${index * -3}s` }}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-indigo-700 shadow-lg"><Icon size={22} /></span>
                <span>
                  <span className="block text-lg font-bold">{title}</span>
                  <span className="mt-1 block text-sm leading-6 text-blue-100">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Reveal>
  </section>
);

export default PartnerCta;
