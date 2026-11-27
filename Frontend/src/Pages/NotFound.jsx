import { Compass, Home, Pill, Stethoscope } from "lucide-react";
import { Link } from "react-router-dom";
import PageNavigation from "../components/PageNavigation";

const NotFound = () => (
  <>
    <PageNavigation />
    <main className="relative isolate flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-slate-950 px-4 py-16 text-white">
      <div className="absolute inset-0 -z-10 bg-grid-dark" aria-hidden="true" />
      <div className="absolute -left-24 top-10 -z-10 h-96 w-96 rounded-full bg-indigo-600/40 blur-3xl animate-blob" aria-hidden="true" />
      <div className="absolute -right-24 bottom-0 -z-10 h-96 w-96 rounded-full bg-cyan-500/30 blur-3xl animate-blob [animation-delay:-6s]" aria-hidden="true" />

      <section className="max-w-xl text-center animate-fade-up">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-cyan-400 shadow-2xl animate-float">
          <Compass size={38} />
        </span>
        <p className="mt-8 text-8xl font-extrabold tracking-tight text-gradient-light sm:text-9xl">404</p>
        <h1 className="mt-2 text-3xl font-extrabold">Page not found</h1>
        <p className="mt-3 text-slate-300">This page may have moved, or the address may be incorrect.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className="inline-flex items-center gap-2 rounded-2xl bg-white px-6 py-3 font-bold text-slate-950 shadow-lg transition hover:-translate-y-0.5">
            <Home size={18} /> Go to Health Saathi home
          </Link>
          <Link to="/doctors" className="inline-flex items-center gap-2 rounded-2xl border border-white/20 px-5 py-3 font-semibold transition hover:bg-white/10">
            <Stethoscope size={18} /> Doctors
          </Link>
          <Link to="/medicines" className="inline-flex items-center gap-2 rounded-2xl border border-white/20 px-5 py-3 font-semibold transition hover:bg-white/10">
            <Pill size={18} /> Medicines
          </Link>
        </div>
      </section>
    </main>
  </>
);

export default NotFound;
