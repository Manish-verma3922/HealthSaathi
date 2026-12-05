import { Activity, AlarmClock, Bot, Building2, CalendarCheck, Droplet, FileHeart, FlaskConical, HeartHandshake, HeartPulse, Pill, ScrollText, Siren, Stethoscope, Syringe, Truck, Users, Video, Wallet } from "lucide-react-native";
import { gradients } from "@/theme";

// Same copy as the website's hero slider (Frontend/src/components/home/HomeHero.jsx).
export const heroSlides = [
  {
    eyebrow: "Online consultation",
    title: "See a doctor",
    highlight: "in minutes, not hours.",
    description: "Video, voice or chat with registered doctors — instantly or at a time that suits you.",
    cta: { label: "Consult a doctor", href: "/patient/doctors" },
    gradient: ["#4338ca", "#2563eb", "#0891b2"],
    icon: Stethoscope,
  },
  {
    eyebrow: "Medicine delivery",
    title: "Medicines delivered",
    highlight: "to your door, fast.",
    description: "Order from licensed pharmacies near you and track your rider live.",
    cta: { label: "Order medicines", href: "/patient/medicines" },
    gradient: ["#047857", "#0d9488", "#0891b2"],
    icon: Pill,
  },
  {
    eyebrow: "Lab tests at home",
    title: "Lab tests at home,",
    highlight: "reports on your phone.",
    description: "Compare verified labs, book home sample collection and get reports here.",
    cta: { label: "Book a lab test", href: "/patient/lab-tests" },
    gradient: ["#6d28d9", "#9333ea", "#4f46e5"],
    icon: FlaskConical,
  },
  {
    eyebrow: "Ambulance",
    title: "One-tap ambulance,",
    highlight: "tracked live by family.",
    description: "SOS sends the nearest verified ambulance at a fixed fare. In a critical emergency always call 108 / 112.",
    cta: { label: "Book an ambulance", href: "/patient/ambulance" },
    gradient: ["#b91c1c", "#e11d48", "#f97316"],
    icon: Siren,
  },
  {
    eyebrow: "Family health records",
    title: "Care for your family,",
    highlight: "all from one account.",
    description: "Book for parents and children, and keep reports and allergies safe.",
    cta: { label: "Set up your family", href: "/patient/family" },
    gradient: ["#be185d", "#c026d3", "#4f46e5"],
    icon: Users,
  },
];

// Same six services as the website's "Our services" section.
export const serviceHighlights = [
  { title: "Online consultation", description: "Video, voice or chat with a doctor.", icon: Video, href: "/patient/doctors", gradient: gradients.blue },
  { title: "Clinic appointments", description: "Pick a free slot in real consulting hours.", icon: CalendarCheck, href: "/patient/doctors", gradient: gradients.indigo },
  { title: "Medicine delivery", description: "Licensed pharmacies, live rider tracking.", icon: Truck, href: "/patient/medicines", gradient: gradients.teal },
  { title: "Lab tests at home", description: "Home sample collection, reports on phone.", icon: FlaskConical, href: "/patient/lab-tests", gradient: gradients.violet },
  { title: "Ambulance", description: "One-tap SOS to the nearest ambulance.", icon: Siren, href: "/patient/ambulance", gradient: gradients.rose },
  { title: "AI health assistant", description: "Describe symptoms in Hindi or English.", icon: Bot, href: "/patient/ai-assistant", gradient: gradients.emerald },
  { title: "Home nursing & physio", description: "Nurse, injection, physio at your home.", icon: HeartHandshake, href: "/patient/home-care", gradient: gradients.rose },
  { title: "Medicine reminders", description: "A notification for every dose.", icon: AlarmClock, href: "/patient/reminders", gradient: gradients.violet },
  { title: "Send prescription", description: "Pharmacist makes your cart.", icon: ScrollText, href: "/patient/rx-requests", gradient: gradients.teal },
  { title: "BP & sugar tracker", description: "Note readings, see the trend.", icon: Activity, href: "/patient/vitals", gradient: gradients.rose },
  { title: "Child vaccinations", description: "Schedule with due-date alerts.", icon: Syringe, href: "/patient/vaccinations", gradient: gradients.emerald },
  { title: "Wallet & refer", description: "Cashback, coupons, refer & earn.", icon: Wallet, href: "/patient/wallet", gradient: gradients.indigo },
  { title: "Health records & ABHA", description: "Reports, prescriptions, ABHA in one place.", icon: FileHeart, href: "/patient/health-records", gradient: gradients.rose },
  { title: "Blood donors", description: "Find or become a donor near you.", icon: Droplet, href: "/patient/blood", gradient: gradients.red },
  { title: "Diabetes & BP care plans", description: "Follow-ups, tests and medicine discounts.", icon: HeartPulse, href: "/patient/care-plans", gradient: gradients.teal },
  { title: "Ayushman hospitals", description: "Hospitals that accept the Ayushman card.", icon: Building2, href: "/patient/ayushman-hospitals", gradient: gradients.amber },
];

export const searchModes = [
  { key: "medicines", label: "Medicines", icon: Pill, placeholder: "Search medicines, e.g. Paracetamol", href: "/patient/medicines" },
  { key: "doctors", label: "Doctors", icon: Stethoscope, placeholder: "Search doctors or specialties", href: "/patient/doctors" },
  { key: "labs", label: "Lab tests", icon: FlaskConical, placeholder: "Search tests, e.g. CBC, Thyroid", href: "/patient/lab-tests" },
];

export const trustPoints = [
  { label: "Verified doctors", icon: Stethoscope },
  { label: "Licensed pharmacies", icon: Pill },
  { label: "Trusted care", icon: HeartHandshake },
];
