import { BellRing, Bot, Check, Mic, ShieldCheck, Smartphone } from "lucide-react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import Reveal from "../home/Reveal";
import DownloadAppButton from "./DownloadAppButton";
import PhoneMockup from "./PhoneMockup";
import { appPageUrl } from "../../utils/appDownload";

const perks = [
  { icon: Bot, text: "AI Saathi in Hindi & English" },
  { icon: Mic, text: "Ask by voice, hear the answer" },
  { icon: BellRing, text: "Medicine & appointment reminders" },
  { icon: Smartphone, text: "Works on most Android phones" },
];

// Home page: invites visitors to get the free Android app (download button, QR for desktop visitors).
const AppDownloadSection = () => (
  <section className="bg-white py-16 sm:py-24" aria-labelledby="get-app-title">
    <Reveal className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="relative isolate overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-8 text-white shadow-2xl shadow-indigo-950/30 sm:p-14">
        <div className="absolute inset-0 -z-10 bg-grid-dark opacity-50" aria-hidden="true" />
        <div className="absolute -left-24 -top-24 -z-10 h-80 w-80 rounded-full bg-indigo-500/30 blur-3xl animate-blob" aria-hidden="true" />
        <div className="absolute -bottom-28 right-0 -z-10 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl animate-blob [animation-delay:-6s]" aria-hidden="true" />

        <div className="grid items-center gap-12 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-emerald-300 ring-1 ring-emerald-300/30">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> New · Android app
            </p>
            <h2 id="get-app-title" className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Health Saathi, <span className="bg-gradient-to-r from-cyan-300 to-emerald-300 bg-clip-text text-transparent">now in your pocket</span>
            </h2>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300">
              Doctors, medicines, lab tests, ambulance and your AI health saathi in one free app. Same account as the website.
            </p>

            <ul className="mt-7 grid max-w-xl gap-3 sm:grid-cols-2">
              {perks.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-sm text-slate-200">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-cyan-300 ring-1 ring-white/15"><Icon size={17} /></span>
                  {text}
                </li>
              ))}
            </ul>

            <div className="mt-9 flex flex-wrap items-center gap-5">
              <DownloadAppButton light />
              <div className="hidden items-center gap-3 rounded-2xl bg-white/5 p-2.5 pr-4 ring-1 ring-white/10 md:flex">
                <span className="rounded-xl bg-[#fff] p-1.5">
                  <QRCodeSVG value={appPageUrl()} size={72} level="M" title="Scan to get the Health Saathi app" />
                </span>
                <span className="text-xs leading-5 text-slate-300">
                  On a computer?<br />Scan with your phone<br />camera to download.
                </span>
              </div>
            </div>

            <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5"><Check size={14} className="text-emerald-400" /> 100% free, no ads</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck size={14} className="text-emerald-400" /> Safe, signed APK</span>
              <Link to="/app" className="font-semibold text-cyan-300 underline-offset-4 hover:underline">How to install →</Link>
            </p>
          </div>

          <div className="relative">
            <div className="absolute left-1/2 top-1/2 -z-10 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-indigo-500/40 to-cyan-400/30 blur-2xl" aria-hidden="true" />
            <PhoneMockup className="animate-float-slow" />
          </div>
        </div>
      </div>
    </Reveal>
  </section>
);

export default AppDownloadSection;
