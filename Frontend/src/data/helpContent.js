import { CalendarCheck, CreditCard, Handshake, Pill, ShieldCheck, UserRound } from "lucide-react";

// Help Center questions, grouped by topic.
export const helpTopics = [
  {
    id: "consultations",
    title: "Doctor consultations",
    icon: CalendarCheck,
    color: "from-indigo-500 to-blue-600",
    questions: [
      ["How do I book a doctor?", "Open Doctors, choose a doctor and tap Book Appointment. Pick a free time slot, choose clinic or online, and send the request. The doctor confirms it, and you can follow it in My Appointments."],
      ["What is “Consult now”?", "Doctors marked “Online now” can take an instant online consultation. Tap Consult now, pay the fee if asked, and the doctor has 3 minutes to accept. If they don't, your payment is refunded automatically."],
      ["How do video calls work?", "Open the consultation from My Appointments and tap the video or phone icon. Allow camera and microphone access in your browser. You can also chat and share reports in the same room."],
      ["Can I change my appointment time?", "Yes. In My Appointments tap Reschedule and choose a new free slot, up to 1 hour before the visit. You can move an appointment twice; the doctor confirms the new time."],
      ["Where is my prescription?", "When the doctor completes the consultation, the prescription appears in My Appointments and Health Records. Download it as a PDF or tap “Order these medicines”."],
    ],
  },
  {
    id: "orders",
    title: "Medicines & delivery",
    icon: Pill,
    color: "from-emerald-500 to-teal-600",
    questions: [
      ["Why can my order have medicines from only one pharmacy?", "Each order is packed and delivered by one pharmacy, so the rider makes a single pickup. Place separate orders for different pharmacies."],
      ["Do I need a prescription?", "Only for medicines marked Rx. Upload a photo or PDF at checkout, or order directly from a prescription a Health Saathi doctor gave you. The pharmacist checks it before accepting."],
      ["How much is delivery?", "Delivery costs a small fee shown at checkout, and is free above the order value shown in your cart."],
      ["How do I track my order?", "Open My Orders and tap Track order to see the status and the rider on the map. Share the 4-digit delivery code with the rider only when you receive the parcel."],
      ["What is railway station handover?", "At pilot stations you can collect medicines on the platform while travelling. Choose station handover at checkout and enter your train, coach and arrival time."],
    ],
  },
  {
    id: "payments",
    title: "Payments & refunds",
    icon: CreditCard,
    color: "from-amber-400 to-orange-500",
    questions: [
      ["Which payment methods are accepted?", "UPI, cards, netbanking and wallets through Razorpay, or cash on delivery for medicine orders."],
      ["When do I get a refund?", "Paid online and then cancelled, rejected or not answered? The refund starts automatically and usually reaches your account in 5–7 working days. See our Refund Policy for details."],
      ["Money was deducted but the order shows unpaid.", "Don't pay again. If the payment was captured it is matched automatically within a few minutes; otherwise it is refunded by Razorpay. Contact us with your order number if it isn't resolved in 24 hours."],
      ["Can I get a receipt?", "Yes. Open My Orders and tap Download receipt."],
    ],
  },
  {
    id: "account",
    title: "Account, family & records",
    icon: UserRound,
    color: "from-pink-500 to-fuchsia-600",
    questions: [
      ["I forgot my password.", "Tap “Forgot password?” on the sign-in page and enter your email. We send a link to choose a new password."],
      ["Can I book for my parents or children?", "Yes. Add them under My Family, then choose who the booking or order is for. Each person has their own health record."],
      ["Who can see my health records?", "Only you, and the doctor you are consulting while that consultation is open. Pharmacies see only the prescription you attach to an order."],
      ["How do I turn on notifications?", "Tap the bell icon and choose “Turn on browser alerts”. You also get emails for important updates."],
    ],
  },
  {
    id: "partners",
    title: "Doctors, pharmacies & riders",
    icon: Handshake,
    color: "from-violet-500 to-indigo-600",
    questions: [
      ["How do I join as a doctor, pharmacy or rider?", "Create an account and choose your role. Our team checks your registration, licence or vehicle details and approves your account, usually within 1–2 working days."],
      ["How and when am I paid?", "Your Earnings page shows what you earned, the platform commission and the payout due. Payouts are sent to your bank account regularly."],
    ],
  },
  {
    id: "safety",
    title: "Safety & privacy",
    icon: ShieldCheck,
    color: "from-cyan-500 to-sky-600",
    questions: [
      ["Is Health Saathi for emergencies?", "No. In a medical emergency call 112 or 108, or go to the nearest hospital."],
      ["How is my data protected?", "Your data is sent over encrypted connections and is used only to provide the service. Read our Privacy Policy to see what we collect and your rights."],
    ],
  },
];
