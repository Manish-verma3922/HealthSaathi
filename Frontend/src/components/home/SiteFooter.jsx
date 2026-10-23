import {
  ArrowUpRight,
  HeartPulse,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import { Link } from "react-router-dom";

const SiteFooter = () => (
  <footer className="bg-slate-950 text-slate-300">
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.3fr_0.8fr_0.8fr_1fr] lg:px-8 lg:py-16">
      <div>
        <Link to="/" className="inline-flex items-center gap-3 text-white">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600">
            <HeartPulse size={24} />
          </span>
          <span>
            <span className="block text-lg font-bold">Health Saathi</span>
            <span className="mt-0.5 block text-[10px] uppercase tracking-[0.18em] text-slate-400">
              Your health partner
            </span>
          </span>
        </Link>
        <p className="mt-5 max-w-sm text-sm leading-6 text-slate-400">
          A healthcare marketplace prototype for exploring doctor profiles,
          sample pharmacy listings and care support.
        </p>
        <p className="mt-4 inline-flex items-start gap-2 text-xs leading-5 text-cyan-100">
          <MapPin size={15} className="mt-0.5 shrink-0" />
          Pilot area previews: Gorakhpur and Lucknow
        </p>
      </div>

      <div>
        <h2 className="font-bold text-white">Explore</h2>
        <ul className="mt-4 space-y-3 text-sm">
          <li><Link className="transition hover:text-white" to="/doctors">Find a doctor</Link></li>
          <li><Link className="transition hover:text-white" to="/medicines">Browse medicines</Link></li>
          <li><Link className="transition hover:text-white" to="/ai-assistant">Health assistant</Link></li>
          <li><Link className="transition hover:text-white" to="/about">About Health Saathi</Link></li>
        </ul>
      </div>

      <div>
        <h2 className="font-bold text-white">Your account</h2>
        <ul className="mt-4 space-y-3 text-sm">
          <li><Link className="transition hover:text-white" to="/login">Sign in</Link></li>
          <li><Link className="transition hover:text-white" to="/register">Create account</Link></li>
          <li><Link className="transition hover:text-white" to="/about">How it works</Link></li>
          <li><Link className="transition hover:text-white" to="/privacy">Privacy Policy</Link></li>
          <li><Link className="transition hover:text-white" to="/terms">Terms of Service</Link></li>
        </ul>
      </div>

      <div>
        <h2 className="font-bold text-white">Contact & support</h2>
        <p className="mt-4 text-sm leading-6 text-slate-400">
          Contact details will be published once support channels are set up.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-400">
            <Mail size={14} /> Support contact pending
          </span>
          <span className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-400">
            <Phone size={14} /> No phone support yet
          </span>
        </div>
      </div>
    </div>

    <div className="border-t border-white/10">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <p>© {new Date().getFullYear()} Health Saathi · Frontend prototype</p>
        <p className="max-w-2xl leading-5">
          Listings, profiles, location estimates and delivery availability are
          sample content—not live medical or pharmacy services.
        </p>
        <Link
          to="/about"
          className="inline-flex shrink-0 items-center gap-1 font-semibold text-slate-300 hover:text-white"
        >
          Learn about the project <ArrowUpRight size={14} />
        </Link>
      </div>
    </div>
  </footer>
);

export default SiteFooter;
