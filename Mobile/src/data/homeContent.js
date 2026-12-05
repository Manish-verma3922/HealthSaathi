import { UserRound, Activity, AlarmClock, Bell, Bot, Building2, CalendarCheck, CalendarDays, ClipboardList, Droplet, FileHeart, FileText, FlaskConical, Handshake, HeartHandshake, HeartPulse, HelpCircle, Info, Mail, Package, Pill, RotateCcw, ScrollText, ShieldCheck, ShoppingBag, Siren, Stethoscope, Syringe, Truck, Users, Video, Wallet } from "lucide-react-native";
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

// Website pages opened inside the app (help, policies, about…).
export const webPage = (path, title) => `/patient/web?path=${encodeURIComponent(path)}&title=${encodeURIComponent(title)}`;

// Every patient feature, grouped. Home shows the popular ones; "All services" shows them all.
// Keep this in step with the website's pages so nothing is missing from the app.
export const serviceGroups = [
  {
    title: "Consult & care",
    items: [
      { key: "consult", title: "Online consultation", short: "Consult", icon: Video, href: "/patient/doctors", gradient: gradients.blue },
      { key: "clinic", title: "Clinic appointments", short: "Clinic visit", icon: CalendarCheck, href: "/patient/doctors", gradient: gradients.indigo },
      { key: "appointments", title: "My appointments", short: "My visits", icon: CalendarDays, href: "/patient/appointments", gradient: gradients.blue },
      { key: "ai", title: "Saathi AI assistant", short: "Ask AI", icon: Bot, href: "/patient/ai-assistant", gradient: gradients.emerald },
      { key: "homecare", title: "Home nursing & physio", short: "Home care", icon: HeartHandshake, href: "/patient/home-care", gradient: gradients.rose },
    ],
  },
  {
    title: "Medicines",
    items: [
      { key: "medicines", title: "Order medicines", short: "Medicines", icon: Pill, href: "/patient/medicines", gradient: gradients.teal },
      { key: "rx", title: "Send prescription", short: "Upload Rx", icon: ScrollText, href: "/patient/rx-requests", gradient: gradients.teal },
      { key: "orders", title: "My orders & tracking", short: "My orders", icon: Package, href: "/patient/orders", gradient: gradients.indigo },
      { key: "reminders", title: "Medicine reminders", short: "Reminders", icon: AlarmClock, href: "/patient/reminders", gradient: gradients.violet },
      { key: "cart", title: "My cart", short: "Cart", icon: ShoppingBag, href: "/patient/cart", gradient: gradients.amber },
    ],
  },
  {
    title: "Tests & emergency",
    items: [
      { key: "labs", title: "Lab tests at home", short: "Lab tests", icon: FlaskConical, href: "/patient/lab-tests", gradient: gradients.violet },
      { key: "labBookings", title: "Lab bookings & reports", short: "Reports", icon: ClipboardList, href: "/patient/lab-bookings", gradient: gradients.violet },
      { key: "ambulance", title: "Ambulance SOS", short: "Ambulance", icon: Siren, href: "/patient/ambulance", gradient: gradients.red },
      { key: "trips", title: "Ambulance trips", short: "Trips", icon: Truck, href: "/patient/ambulance/history", gradient: gradients.rose },
      { key: "blood", title: "Blood donors", short: "Blood", icon: Droplet, href: "/patient/blood", gradient: gradients.red },
    ],
  },
  {
    title: "My health",
    items: [
      { key: "records", title: "Health records & ABHA", short: "Records", icon: FileHeart, href: "/patient/health-records", gradient: gradients.rose },
      { key: "vitals", title: "BP & sugar tracker", short: "BP & sugar", icon: Activity, href: "/patient/vitals", gradient: gradients.rose },
      { key: "vaccines", title: "Child vaccinations", short: "Vaccines", icon: Syringe, href: "/patient/vaccinations", gradient: gradients.emerald },
      { key: "carePlans", title: "Diabetes & BP care plans", short: "Care plans", icon: HeartPulse, href: "/patient/care-plans", gradient: gradients.teal },
      { key: "family", title: "My family", short: "Family", icon: Users, href: "/patient/family", gradient: gradients.indigo },
    ],
  },
  {
    title: "Money & more",
    items: [
      { key: "wallet", title: "Wallet & refer", short: "Wallet", icon: Wallet, href: "/patient/wallet", gradient: gradients.indigo },
      { key: "ayushman", title: "Ayushman hospitals", short: "Ayushman", icon: Building2, href: "/patient/ayushman-hospitals", gradient: gradients.amber },
      { key: "notifications", title: "Notifications", short: "Alerts", icon: Bell, href: "/patient/notifications", gradient: gradients.blue },
      { key: "profile", title: "Edit profile", short: "Profile", icon: UserRound, href: "/patient/profile", gradient: gradients.indigo },
    ],
  },
  {
    title: "Help & about",
    items: [
      { key: "help", title: "Help centre", short: "Help", icon: HelpCircle, href: webPage("/help", "Help centre"), gradient: gradients.blue },
      { key: "contact", title: "Contact us", short: "Contact", icon: Mail, href: webPage("/contact", "Contact us"), gradient: gradients.teal },
      { key: "about", title: "About Health Saathi", short: "About", icon: Info, href: webPage("/about", "About Health Saathi"), gradient: gradients.indigo },
      { key: "partners", title: "Partner with us", short: "Partners", icon: Handshake, href: webPage("/partners", "Partner with us"), gradient: gradients.emerald },
      { key: "privacy", title: "Privacy policy", short: "Privacy", icon: ShieldCheck, href: webPage("/privacy", "Privacy policy"), gradient: gradients.violet },
      { key: "terms", title: "Terms of service", short: "Terms", icon: FileText, href: webPage("/terms", "Terms of Service"), gradient: gradients.violet },
      { key: "refund", title: "Refund policy", short: "Refunds", icon: RotateCcw, href: webPage("/refund-policy", "Refund policy"), gradient: gradients.amber },
      { key: "shipping", title: "Shipping policy", short: "Shipping", icon: Truck, href: webPage("/shipping-policy", "Shipping policy"), gradient: gradients.amber },
    ],
  },
];

const allServices = serviceGroups.flatMap((group) => group.items);
// The eight shortcuts on the home screen (the last tile opens "All services").
export const popularServices = ["consult", "medicines", "labs", "ambulance", "rx", "records", "homecare"].map((key) => allServices.find((item) => item.key === key));
