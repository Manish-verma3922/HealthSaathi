import {
  BellRing,
  Bot,
  ClipboardList,
  CreditCard,
  FileText,
  FlaskConical,
  Share2,
  Siren,
  MapPinned,
  RotateCcw,
  TrainFront,
  Users,
  Video,
} from "lucide-react";

const features = [
  { label: "Video consultations", icon: Video },
  { label: "Lab tests at home", icon: FlaskConical },
  { label: "One-tap ambulance SOS", icon: Siren },
  { label: "Family live-tracking link", icon: Share2 },
  { label: "AI health assistant", icon: Bot },
  { label: "Digital prescriptions", icon: FileText },
  { label: "Live order tracking", icon: MapPinned },
  { label: "Railway station handover", icon: TrainFront },
  { label: "Family health records", icon: ClipboardList },
  { label: "Book for parents & kids", icon: Users },
  { label: "Secure Razorpay payments", icon: CreditCard },
  { label: "Automatic refunds", icon: RotateCcw },
  { label: "Appointment reminders", icon: BellRing },
];

// An endless, gently scrolling strip of what Health Saathi offers.
const FeatureMarquee = () => (
  <section aria-label="Features" className="overflow-hidden bg-white pb-6 pt-14">
    <div className="marquee-mask">
      <ul className="flex w-max animate-marquee gap-4 hover:[animation-play-state:paused]">
        {[...features, ...features].map(({ label, icon: Icon }, index) => (
          <li
            key={`${label}-${index}`}
            aria-hidden={index >= features.length}
            className="flex shrink-0 items-center gap-2.5 rounded-full border border-slate-200 bg-gradient-to-r from-white to-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 text-white"><Icon size={14} /></span>
            {label}
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default FeatureMarquee;
