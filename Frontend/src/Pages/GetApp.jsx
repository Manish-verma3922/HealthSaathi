import { CheckCircle2, Download, FileCheck2, Info, ShieldCheck, Smartphone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import Navbar from "../components/Navbar";
import DownloadAppButton, { AndroidLogo } from "../components/app/DownloadAppButton";
import PhoneMockup from "../components/app/PhoneMockup";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { ANDROID_APK_URL, APP_SIZE, APP_VERSION, appPageUrl } from "../utils/appDownload";

const steps = [
  { icon: Download, title: "Download the APK", text: `Tap “Download for Android” and wait for the file (${APP_SIZE}) to finish downloading.` },
  { icon: ShieldCheck, title: "Allow the install", text: "Open the file. If Android asks, allow “Install unknown apps” for your browser or Files app." },
  { icon: CheckCircle2, title: "Install & sign in", text: "Tap Install, open Health Saathi and sign in with your website account." },
];

const faqs = [
  ["Is the app free?", "Yes. The app is completely free, with no ads and no subscription."],
  ["Why isn't it on the Play Store?", "It's coming to the Play Store soon. Until then you can install it directly from here."],
  ["Is it safe to install?", "Yes. The APK is built and signed by Health Saathi on Expo's build servers. Only download it from this page."],
  ["How do I update?", "Most updates arrive inside the app on their own. For a big update, download the new APK from this page and install it over the old one; your data stays."],
  ["Is there an iPhone app?", "Not yet. On iPhone, use the website in Safari, it works the same."],
];

// /app: download the free Android app, with install steps (QR codes on the home page point here).
const GetApp = () => {
  useDocumentTitle("Download the Health Saathi app");
  return (
    <>
      <Navbar />
      <main className="overflow-x-hidden bg-slate-50">
        <section className="relative isolate overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white">
          <div className="absolute inset-0 -z-10 bg-grid-dark opacity-50" aria-hidden="true" />
          <div className="absolute -right-24 top-10 -z-10 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl animate-blob" aria-hidden="true" />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.2fr_0.8fr] lg:px-8">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.16em] text-emerald-300 ring-1 ring-white/15">
                <AndroidLogo size={14} /> Android app · v{APP_VERSION}
              </p>
              <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">Get the free Health Saathi app</h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-slate-300">
                Book doctors, order medicines, track your health and talk to your AI saathi by voice, right from your phone.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <DownloadAppButton light />
                <div className="hidden items-center gap-3 rounded-2xl bg-white/5 p-2.5 pr-4 ring-1 ring-white/10 md:flex">
                  <span className="rounded-xl bg-[#fff] p-1.5"><QRCodeSVG value={appPageUrl()} size={72} level="M" title="Scan to open this page on your phone" /></span>
                  <span className="text-xs leading-5 text-slate-300">Scan with your phone<br />to download there.</span>
                </div>
              </div>
              {!ANDROID_APK_URL && (
                <p role="status" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-400/15 px-3 py-2 text-sm text-amber-200 ring-1 ring-amber-300/30">
                  <Info size={16} /> The download link will be here very soon.
                </p>
              )}
            </div>
            <PhoneMockup className="animate-float-slow" />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Install in 3 easy steps</h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="relative rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <span className="absolute right-5 top-4 text-5xl font-black text-indigo-500/15">{index + 1}</span>
                <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><Icon size={22} /></span>
                <h3 className="relative mt-4 text-lg font-bold text-slate-900">{title}</h3>
                <p className="relative mt-2 text-sm leading-6 text-slate-600">{text}</p>
              </li>
            ))}
          </ol>

          <div className="mt-14 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Questions</h2>
              <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-slate-600">
                <Smartphone size={18} className="mt-0.5 shrink-0 text-indigo-600" /> Needs Android 7 or newer. One account works on the app and the website.
              </p>
              <p className="mt-3 flex items-start gap-2 text-sm leading-6 text-slate-600">
                <FileCheck2 size={18} className="mt-0.5 shrink-0 text-indigo-600" /> Only install the app from this page or the Play Store.
              </p>
            </div>
            <div className="space-y-3">
              {faqs.map(([question, answer]) => (
                <details key={question} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm open:shadow-md">
                  <summary className="cursor-pointer list-none font-semibold text-slate-900 marker:hidden">
                    <span className="flex items-center justify-between gap-4">{question}<span className="text-xl text-slate-400 transition group-open:rotate-45">+</span></span>
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>
    </>
  );
};

export default GetApp;
