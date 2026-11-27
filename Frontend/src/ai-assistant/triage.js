import { AlertTriangle, HeartPulse, Siren, Stethoscope } from "lucide-react";

// How urgent the assistant judged the problem, with the words and colours shown to patients.
// tone: the small badge; bar: the coloured header of the result card.
export const TRIAGE = {
  emergency: {
    label: "Emergency — abhi hospital jaayein",
    hint: "112 ya 108 par call karein. Online salah ka intezaar na karein.",
    tone: "bg-red-600 text-white",
    bar: "bg-red-600 text-white",
    icon: Siren,
  },
  see_doctor_today: {
    label: "Aaj hi doctor ko dikhayein",
    hint: "Isse kal tak na taalein.",
    tone: "bg-orange-100 text-orange-900 ring-1 ring-orange-200",
    bar: "bg-orange-500 text-white",
    icon: AlertTriangle,
  },
  see_doctor_soon: {
    label: "1–2 din mein doctor ko dikhayein",
    hint: "Tab tak neeche di gayi dekhbhaal karein.",
    tone: "bg-amber-50 text-amber-900 ring-1 ring-amber-200",
    bar: "bg-amber-400 text-amber-950",
    icon: Stethoscope,
  },
  self_care: {
    label: "Abhi ghar par dekhbhaal kaafi hai",
    hint: "2–3 din mein aaram na ho to doctor ko dikhayein.",
    tone: "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200",
    bar: "bg-emerald-500 text-white",
    icon: HeartPulse,
  },
};
