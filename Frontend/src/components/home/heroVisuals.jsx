import {
  Activity,
  AlarmClock,
  BadgeCheck,
  Bike,
  Bot,
  CalendarCheck,
  CheckCircle2,
  Gift,
  HeartHandshake,
  Languages,
  TicketPercent,
  Syringe,
  Wallet,
  FileText,
  FlaskConical,
  HeartPulse,
  Home,
  MapPin,
  Mic,
  Pill,
  Share2,
  ShieldPlus,
  Siren,
  Stethoscope,
  Video,
} from "lucide-react";
import labPhoto from "../../assets/about/lab.webp";
import ambulancePhoto from "../../assets/about/ambulance.webp";

const Glass = ({ className = "", children }) => (
  <div className={`rounded-3xl border border-white/15 bg-white/10 shadow-2xl shadow-black/20 backdrop-blur-xl ${className}`}>{children}</div>
);

const FloatingChip = ({ className = "", icon: Icon, children, tone = "emerald" }) => {
  const tones = {
    emerald: "bg-emerald-400/20 text-emerald-200",
    cyan: "bg-cyan-400/20 text-cyan-200",
    pink: "bg-pink-400/20 text-pink-200",
    amber: "bg-amber-400/20 text-amber-200",
  };
  return (
    <div className={`absolute flex items-center gap-2.5 rounded-2xl border border-white/15 bg-slate-900/70 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xl backdrop-blur-xl ${className}`}>
      <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${tones[tone]}`}><Icon size={16} /></span>
      {children}
    </div>
  );
};

// Slide 1: a live video consultation.
export const ConsultVisual = () => (
  <div className="relative mx-auto h-[25rem] w-full max-w-md sm:h-[27rem]">
    <Glass className="absolute inset-x-6 top-4 bottom-10 overflow-hidden p-4 animate-float-slow">
      <div className="relative h-full overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-500/60 via-blue-600/50 to-cyan-500/40">
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="relative">
            <span className="absolute inset-0 rounded-full bg-white/30 animate-ping-slow" />
            <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-white/90 text-indigo-700 shadow-xl">
              <Stethoscope size={42} />
            </div>
          </div>
          <p className="mt-4 text-base font-bold text-white">Dr. Ananya Rao</p>
          <p className="text-xs text-indigo-100">General Physician · on call</p>
          <div className="mt-4 flex h-8 items-end gap-1" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
              <span key={bar} className="w-1.5 origin-bottom rounded-full bg-white/80 animate-wave" style={{ height: "100%", animationDelay: `${bar * 0.12}s` }} />
            ))}
          </div>
        </div>
        <div className="absolute bottom-3 right-3 h-20 w-16 rounded-xl border-2 border-white/60 bg-gradient-to-br from-pink-400 to-orange-300" />
        <div className="absolute bottom-3 left-3 flex gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white"><Mic size={16} /></span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white"><Video size={16} /></span>
          <span className="flex h-9 w-14 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">END</span>
        </div>
      </div>
    </Glass>
    <FloatingChip icon={BadgeCheck} className="-left-2 top-14 animate-float" tone="emerald">Doctor verified</FloatingChip>
    <FloatingChip icon={FileText} className="-right-2 bottom-4 animate-float [animation-delay:1.5s]" tone="cyan">
      <span>Prescription sent<span className="block text-[10px] font-normal text-slate-300">PDF · 2 medicines</span></span>
    </FloatingChip>
  </div>
);

// Slide 2: medicines on the way, with a moving rider.
export const DeliveryVisual = () => (
  <div className="relative mx-auto h-[25rem] w-full max-w-md sm:h-[27rem]">
    <Glass className="absolute inset-x-6 top-6 p-5 animate-float-slow">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">Order #A7C2F1</p>
          <p className="mt-1 text-lg font-bold text-white">Out for delivery</p>
        </div>
        <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-bold text-emerald-200">12 min</span>
      </div>
      <div className="relative mt-6 h-12">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/15" />
        <div className="absolute left-0 top-1/2 h-1.5 w-3/4 -translate-y-1/2 rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" />
        <span className="absolute top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-emerald-600 shadow-lg animate-ride"><Bike size={18} /></span>
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-slate-300">
        <span>Pharmacy</span><span>Your home</span>
      </div>
      <ul className="mt-5 space-y-2.5">
        {[["Paracetamol 650", "₹30"], ["Vitamin C 500", "₹85"], ["ORS sachets × 4", "₹60"]].map(([name, price]) => (
          <li key={name} className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2.5 text-sm text-white">
            <span className="flex items-center gap-2"><Pill size={15} className="text-emerald-300" /> {name}</span>
            <span className="font-semibold">{price}</span>
          </li>
        ))}
      </ul>
    </Glass>
    <FloatingChip icon={MapPin} className="-right-1 top-0 animate-float" tone="pink">Live tracking</FloatingChip>
    <FloatingChip icon={CheckCircle2} className="-left-1 bottom-2 animate-float [animation-delay:1.2s]" tone="emerald">
      <span>Pharmacist approved<span className="block text-[10px] font-normal text-slate-300">Prescription checked</span></span>
    </FloatingChip>
  </div>
);

// Slide 3: the family's health records.
export const FamilyVisual = () => (
  <div className="relative mx-auto h-[25rem] w-full max-w-md sm:h-[27rem]">
    <Glass className="absolute inset-x-6 top-8 p-5 animate-float-slow">
      <p className="text-xs font-semibold uppercase tracking-wider text-pink-200">My family</p>
      <ul className="mt-4 space-y-3">
        {[
          { name: "Kamla Devi", relation: "Mother · 64", chip: "Allergic: Penicillin", color: "from-pink-400 to-rose-500" },
          { name: "Ravi Kumar", relation: "Myself · 36", chip: "Blood group O+", color: "from-indigo-400 to-blue-500" },
          { name: "Aarav", relation: "Son · 8", chip: "Vaccines up to date", color: "from-amber-300 to-orange-500" },
        ].map((person) => (
          <li key={person.name} className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
            <span className={`flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br ${person.color} text-sm font-bold text-white`}>{person.name[0]}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-white">{person.name}</span>
              <span className="block text-xs text-slate-300">{person.relation}</span>
            </span>
            <span className="hidden rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-white sm:inline">{person.chip}</span>
          </li>
        ))}
      </ul>
    </Glass>
    <FloatingChip icon={HeartPulse} className="-right-1 top-0 animate-float" tone="pink">Reports in one place</FloatingChip>
    <FloatingChip icon={ShieldPlus} className="-left-1 bottom-4 animate-float [animation-delay:1.4s]" tone="amber">
      <span>Shared only with your doctor<span className="block text-[10px] font-normal text-slate-300">During the consultation</span></span>
    </FloatingChip>
  </div>
);

const HeroPhoto = ({ src, alt }) => (
  <img src={src} alt={alt} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
);

// Slide 4: a lab test booked for home sample collection, report ready.
export const LabVisual = () => (
  <div className="relative mx-auto h-[25rem] w-full max-w-md sm:h-[27rem]">
    <Glass className="absolute inset-x-6 top-4 bottom-16 overflow-hidden animate-float-slow">
      <HeroPhoto src={labPhoto} alt="A diagnostic laboratory with testing machines" />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
      <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/95 p-4 text-slate-900 shadow-xl">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold">Full Body Checkup</p>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-700">Report ready</span>
        </div>
        <p className="mt-1 text-xs text-slate-500">Home collection · Verified by pathologist</p>
        <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-violet-700"><FileText size={14} /> Download PDF report</div>
      </div>
    </Glass>
    <FloatingChip icon={FlaskConical} className="-left-2 top-12 animate-float" tone="pink">
      <span>Compare lab prices<span className="block text-[10px] font-normal text-slate-300">From ₹199</span></span>
    </FloatingChip>
    <FloatingChip icon={Home} className="-right-2 bottom-2 animate-float [animation-delay:1.5s]" tone="emerald">
      <span>Sample from home<span className="block text-[10px] font-normal text-slate-300">Pick your time slot</span></span>
    </FloatingChip>
  </div>
);

// Slide 5: an ambulance on its way, tracked live with an ETA.
export const AmbulanceVisual = () => (
  <div className="relative mx-auto h-[25rem] w-full max-w-md sm:h-[27rem]">
    <Glass className="absolute inset-x-6 top-4 bottom-16 overflow-hidden animate-float-slow">
      <HeroPhoto src={ambulancePhoto} alt="An ambulance with its lights on" />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
      <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-slate-950/85 p-4 text-white shadow-xl backdrop-blur">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold">Ambulance is on the way</p>
          <span className="rounded-full bg-red-500 px-2.5 py-1 text-[11px] font-black">6 min</span>
        </div>
        <p className="mt-1 font-mono text-base font-black tracking-wider">UP53 CD 5678</p>
        <p className="text-xs text-slate-300">Verified driver · Fixed fare</p>
      </div>
    </Glass>
    <FloatingChip icon={Siren} className="-left-2 top-12 animate-float" tone="pink">
      <span>One-tap SOS<span className="block text-[10px] font-normal text-slate-300">Nearest ambulance</span></span>
    </FloatingChip>
    <FloatingChip icon={Share2} className="-right-2 bottom-2 animate-float [animation-delay:1.5s]" tone="cyan">
      <span>Family tracks live<span className="block text-[10px] font-normal text-slate-300">Share a link</span></span>
    </FloatingChip>
  </div>
);

// Slide: nursing and physiotherapy booked for a visit at home.
export const HomeCareVisual = () => (
  <div className="relative mx-auto h-[25rem] w-full max-w-md sm:h-[27rem]">
    <Glass className="absolute inset-x-6 top-8 p-5 animate-float-slow">
      <p className="text-xs font-semibold uppercase tracking-wider text-rose-200">Care at home</p>
      <ul className="mt-4 space-y-2.5">
        {[
          ["Nurse visit", "Vitals, medicines, guidance", "from-rose-400 to-pink-500"],
          ["Physiotherapy", "Back, joints, stroke recovery", "from-amber-300 to-orange-500"],
          ["Elder care attendant", "Bathing, feeding, walking", "from-violet-400 to-indigo-500"],
          ["Mother & newborn care", "Baby bath, feeding support", "from-emerald-300 to-teal-500"],
        ].map(([name, hint, color]) => (
          <li key={name} className="flex items-center gap-3 rounded-2xl bg-white/10 p-2.5">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${color} text-white`}><HeartHandshake size={17} /></span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-white">{name}</span>
              <span className="block truncate text-xs text-slate-300">{hint}</span>
            </span>
          </li>
        ))}
      </ul>
    </Glass>
    <FloatingChip icon={CalendarCheck} className="-right-1 top-0 animate-float" tone="emerald">
      <span>Visit confirmed<span className="block text-[10px] font-normal text-slate-300">Tomorrow · 10:00 AM</span></span>
    </FloatingChip>
    <FloatingChip icon={Home} className="-left-1 bottom-2 animate-float [animation-delay:1.4s]" tone="pink">
      <span>1 to 30 visits<span className="block text-[10px] font-normal text-slate-300">Price shown before booking</span></span>
    </FloatingChip>
  </div>
);

// Slide: the AI health assistant answering in Hindi.
export const AssistantVisual = () => (
  <div className="relative mx-auto h-[25rem] w-full max-w-md sm:h-[27rem]">
    <Glass className="absolute inset-x-6 top-6 p-5 animate-float-slow">
      <div className="flex items-center gap-3 border-b border-white/10 pb-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-600 text-white"><Bot size={20} /></span>
        <span>
          <span className="block text-sm font-bold text-white">Health assistant</span>
          <span className="flex items-center gap-1.5 text-[11px] text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Online</span>
        </span>
      </div>
      <div className="mt-4 space-y-3 text-sm">
        <p className="ml-auto max-w-[80%] rounded-2xl rounded-br-md bg-blue-500 px-3.5 py-2.5 text-white">Mujhe 2 din se bukhar aur sar dard hai.</p>
        <p className="max-w-[88%] rounded-2xl rounded-bl-md bg-white/90 px-3.5 py-2.5 text-slate-800">
          Paani khoob piyein aur aaram karein. Agar bukhar 3 din se zyada rahe ya saans lene mein dikkat ho, to doctor ko dikhayein.
        </p>
        <span className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white">
          <Stethoscope size={14} /> Consult a General Physician
        </span>
      </div>
    </Glass>
    <FloatingChip icon={Languages} className="-right-1 top-0 animate-float" tone="cyan">Hindi & English</FloatingChip>
    <FloatingChip icon={ShieldPlus} className="-left-1 bottom-2 animate-float [animation-delay:1.4s]" tone="amber">
      <span>Guidance, not a diagnosis<span className="block text-[10px] font-normal text-slate-300">Tells you when to see a doctor</span></span>
    </FloatingChip>
  </div>
);

// Slide: daily health tools - dose reminders, BP trend and the next vaccine.
export const DailyHealthVisual = () => (
  <div className="relative mx-auto h-[25rem] w-full max-w-md sm:h-[27rem]">
    <Glass className="absolute inset-x-6 top-6 space-y-3 p-5 animate-float-slow">
      <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-400/25 text-indigo-100"><AlarmClock size={19} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-white">8:00 AM · Metformin 500</span>
          <span className="block text-xs text-slate-300">Morning dose</span>
        </span>
        <span className="rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200">Taken</span>
      </div>
      <div className="rounded-2xl bg-white/10 p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-bold text-white"><Activity size={16} className="text-pink-300" /> Blood pressure</span>
          <span className="text-sm font-extrabold text-white">126/82</span>
        </div>
        <div className="mt-3 flex h-14 items-end gap-1.5" aria-hidden="true">
          {[70, 82, 64, 76, 58, 66, 54, 60].map((height, index) => (
            <span key={index} className="flex-1 rounded-t-md bg-gradient-to-t from-pink-500/70 to-rose-300" style={{ height: `${height}%` }} />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-200"><Syringe size={19} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-white">Aarav · MMR 2nd dose</span>
          <span className="block text-xs text-slate-300">Due in 5 days</span>
        </span>
      </div>
    </Glass>
    <FloatingChip icon={Pill} className="-left-1 bottom-0 animate-float [animation-delay:1.2s]" tone="amber">
      <span>Reorder reminder<span className="block text-[10px] font-normal text-slate-300">Before you run out</span></span>
    </FloatingChip>
  </div>
);

// Slide: wallet balance, an offer coupon and refer-a-friend.
export const WalletVisual = () => (
  <div className="relative mx-auto h-[25rem] w-full max-w-md sm:h-[27rem]">
    <Glass className="absolute inset-x-6 top-6 p-5 animate-float-slow">
      <div className="rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-600 to-cyan-500 p-5 text-white shadow-xl">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-100"><Wallet size={14} /> Health Saathi wallet</p>
        <p className="mt-2 text-3xl font-extrabold">₹150</p>
        <p className="mt-1 text-xs text-blue-100">Use it to pay for medicine orders</p>
      </div>
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-amber-300/60 bg-amber-300/10 p-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-300/25 text-amber-200"><TicketPercent size={19} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-white">Offer coupon</span>
          <span className="block text-xs text-slate-300">Applied at checkout</span>
        </span>
        <span className="rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] font-bold text-emerald-200">Saved ₹45</span>
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white/10 p-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink-400/20 text-pink-200"><Gift size={19} /></span>
        <span className="min-w-0 text-sm">
          <span className="block font-bold text-white">Refer a friend</span>
          <span className="block text-xs text-slate-300">Both of you get wallet credit</span>
        </span>
      </div>
    </Glass>
  </div>
);
