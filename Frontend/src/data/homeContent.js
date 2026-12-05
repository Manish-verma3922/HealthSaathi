import {
  AlarmClock,
  HeartHandshake,
  ScrollText,
  Activity,
  Baby,
  Bot,
  Bandage,
  Building2,
  Droplet,
  Repeat,
  Bone,
  Brain,
  CalendarCheck,
  ClipboardList,
  Ear,
  Eye,
  FlaskConical,
  HeartPulse,
  Pill,
  Siren,
  Smile,
  Stethoscope,
  TrainFront,
  Truck,
  Users,
  Syringe,
  Video,
  Wallet,
} from "lucide-react";

export const medicineCategories = [
  { name: "Pain Relief", icon: Bandage, color: "rose" },
  { name: "Cold & Fever", icon: Activity, color: "amber" },
  { name: "Vitamins", icon: HeartPulse, color: "emerald" },
  { name: "Digestive Care", icon: Pill, color: "violet" },
];

// The main services, shown as large cards on the home page.
export const coreServices = [
  {
    title: "Online consultation",
    description: "Video, voice or chat with a doctor — instantly or at a time that suits you.",
    icon: Video,
    href: "/doctors",
    label: "Consult now",
    color: "blue",
  },
  {
    title: "Clinic appointments",
    description: "Pick a free slot in the doctor's real consulting hours. No waiting on calls.",
    icon: CalendarCheck,
    href: "/doctors",
    label: "Book a visit",
    color: "indigo",
  },
  {
    title: "Medicine delivery",
    description: "Order from licensed pharmacies near you and track your rider live.",
    icon: Truck,
    href: "/medicines",
    label: "Order medicines",
    color: "teal",
  },
  {
    title: "Lab tests at home",
    description: "Compare verified labs, book home sample collection and get reports on your phone.",
    icon: FlaskConical,
    href: "/lab-tests",
    label: "Book a test",
    color: "indigo",
  },
  {
    title: "Ambulance",
    description: "One-tap SOS to the nearest verified ambulance, tracked live by your family.",
    icon: Siren,
    href: "/ambulance",
    label: "Get help",
    color: "rose",
  },
  {
    title: "Nursing & physiotherapy at home",
    description: "Nurse visits, injections, wound dressing, physiotherapy, elder care and newborn care at your home.",
    icon: HeartHandshake,
    href: "/home-care",
    label: "Book care",
    color: "rose",
  },
];

// Everyday health tools, shown as compact tiles under the main services.
export const healthTools = [
  {
    title: "Medicine reminders",
    description: "Get a notification for every dose, and a reminder to reorder before you run out.",
    icon: AlarmClock,
    href: "/reminders",
    label: "Set reminders",
    color: "indigo",
  },
  {
    title: "Send prescription, get medicines",
    description: "Just upload the doctor's parchi. The pharmacist makes your cart and sends the price.",
    icon: ScrollText,
    href: "/rx-requests",
    label: "Upload prescription",
    color: "teal",
  },
  {
    title: "AI health assistant",
    description: "Describe your symptoms in Hindi or English and get guidance on what to do next.",
    icon: Bot,
    href: "/ai-assistant",
    label: "Ask now",
    color: "blue",
  },
  {
    title: "Railway station handover",
    description: "Travelling? Get medicines handed over at your railway station.",
    icon: TrainFront,
    href: "/medicines",
    label: "See stations",
    color: "amber",
  },
  {
    title: "Digital health records",
    description: "Prescriptions, reports, allergies and blood group — safe in one place.",
    icon: ClipboardList,
    href: "/health-records",
    label: "Open records",
    color: "emerald",
  },
  {
    title: "Care for your family",
    description: "Book doctors and order medicines for parents and children from one account.",
    icon: Users,
    href: "/family",
    label: "Add family",
    color: "rose",
  },
  {
    title: "BP & sugar tracker",
    description: "Note BP, sugar, weight and oxygen readings and see the trend over months.",
    icon: Activity,
    href: "/vitals",
    label: "Track vitals",
    color: "rose",
  },
  {
    title: "Child vaccinations",
    description: "Full vaccine schedule for your children with reminders before every due date.",
    icon: Syringe,
    href: "/vaccinations",
    label: "See schedule",
    color: "emerald",
  },
  {
    title: "Wallet, coupons & refer",
    description: "Pay from your wallet, apply offer coupons at checkout, and earn credit when a friend you refer orders.",
    icon: Wallet,
    href: "/wallet",
    label: "Open wallet",
    color: "indigo",
  },
  {
    title: "Diabetes & BP care plans",
    description: "Monthly doctor follow-ups, regular tests and medicine discounts for one fixed price.",
    icon: HeartPulse,
    href: "/care-plans",
    label: "See plans",
    color: "emerald",
  },
  {
    title: "Monthly medicine refills",
    description: "Repeat your BP, sugar or thyroid order every month. We remind you and you reorder in one tap.",
    icon: Repeat,
    href: "/my-orders",
    label: "Set up refills",
    color: "indigo",
  },
  {
    title: "Blood donors",
    description: "Find donors near you in an emergency, or register and help save a life.",
    icon: Droplet,
    href: "/blood",
    label: "Find donors",
    color: "rose",
  },
  {
    title: "Ayushman card hospitals",
    description: "Hospitals near you where the Ayushman Bharat card gives free treatment up to ₹5 lakh.",
    icon: Building2,
    href: "/ayushman-hospitals",
    label: "Find hospitals",
    color: "amber",
  },
];

export const specialties = [
  { name: "General Physician", icon: Stethoscope, hint: "Fever, cold, infections" },
  { name: "Pediatrician", icon: Baby, hint: "Child health & vaccines" },
  { name: "Cardiologist", icon: HeartPulse, hint: "Heart & blood pressure" },
  { name: "Dermatologist", icon: Smile, hint: "Skin, hair & nails" },
  { name: "Orthopedic", icon: Bone, hint: "Bones, joints & back pain" },
  { name: "Neurologist", icon: Brain, hint: "Headache, nerves & sleep" },
  { name: "ENT", icon: Ear, hint: "Ear, nose & throat" },
  { name: "Ophthalmologist", icon: Eye, hint: "Eyes & vision" },
];

export const howItWorksSteps = [
  {
    number: "01",
    title: "Find the right doctor",
    description: "Compare specialists by experience, fee and verified patient ratings.",
  },
  {
    number: "02",
    title: "Consult and get a prescription",
    description: "Talk by video or visit the clinic. Your e-prescription arrives as a PDF.",
  },
  {
    number: "03",
    title: "Get medicines delivered",
    description: "Order the prescribed medicines in one tap and track delivery live.",
  },
];

export const faqs = [
  {
    question: "How do online consultations work?",
    answer: "Choose a doctor who is online now or book a slot. Pay the fee securely, then chat, share reports and talk by video or voice inside Health Saathi. The doctor sends your prescription as a PDF when the consultation ends.",
  },
  {
    question: "What if the doctor declines or I cancel?",
    answer: "Online consultation fees are refunded automatically if the doctor declines, cancels or does not respond, or if you cancel before the visit. Refunds reach your account in 5–7 working days.",
  },
  {
    question: "Do I need a prescription to order medicines?",
    answer: "Only for medicines marked Rx. Upload a photo or PDF of your prescription at checkout — or order straight from a prescription a Health Saathi doctor gave you. The pharmacist checks it before accepting.",
  },
  {
    question: "Can I book for my parents or children?",
    answer: "Yes. Add family members once, then choose who a consultation or order is for. Each person has their own health record, so the doctor sees the right allergies and reports.",
  },
  {
    question: "Is my health information private?",
    answer: "Your records are visible only to you and to the doctor you are consulting, and only during that consultation. Files are stored securely and never shared with pharmacies except the prescription you attach to an order.",
  },
  {
    question: "How do lab tests with home collection work?",
    answer: "Search a test or package, compare prices across verified labs and pick a time slot. A collector from the lab comes to your address, and the pathologist-verified report appears in My Lab Bookings as a PDF. You choose whether your doctors can see it.",
  },
  {
    question: "How does ambulance booking work, and is it safe?",
    answer: "Tap SOS or book with your pickup and hospital. The nearest verified ambulance gets the request; you see its number plate, driver and a fixed fare, and share a live link with family. The trip starts only when you give the crew your 4-digit code. In a life-threatening emergency, always call 108 or 112 first.",
  },
  {
    question: "How does railway station handover work?",
    answer: "At checkout, choose a pilot station, your train number, coach and arrival time. A delivery partner hands the parcel over at the station when your train arrives.",
  },
  {
    question: "What can I book under nursing and home care?",
    answer: "Nurse visits, injections, wound dressing, catheter care, physiotherapy, elder care attendants and mother & newborn care. Pick the service, the number of visits (1 to 30), a time at least 2 hours ahead and the address on the map. You see the full price before you confirm.",
  },
  {
    question: "How do medicine reminders work?",
    answer: "Add a medicine with its dose times and the days to take it. Health Saathi sends a notification at every dose time, lets you mark it taken or skipped, and reminds you to reorder before your stock runs out.",
  },
  {
    question: "How do the wallet, coupons and referrals work?",
    answer: "Refunds and referral rewards go into your Health Saathi wallet, and you can use the balance to pay for medicine orders. Current offer coupons are shown on the home page and can be applied at checkout. Share your referral code: when your friend's first order is delivered, both of you get wallet credit.",
  },
  {
    question: "Can the AI health assistant replace a doctor?",
    answer: "No. The assistant asks about your symptoms in Hindi or English and suggests what to do next, such as home care, which specialist to see or when to go to hospital. It does not diagnose or prescribe. For any serious symptom, consult a doctor or call 108 / 112.",
  },
];
