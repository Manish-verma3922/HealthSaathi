import { AlertTriangle, HeartPulse, Siren, Stethoscope } from "lucide-react-native";
import { palette } from "@/theme";

// How urgent the assistant judged the problem (same words as the website's triage.js).
export const TRIAGE = {
  emergency: {
    label: "Emergency — abhi hospital jaayein",
    hint: "112 ya 108 par call karein. Online salah ka intezaar na karein.",
    bar: palette.red[600],
    text: palette.white,
    badge: "danger",
    icon: Siren,
  },
  see_doctor_today: {
    label: "Aaj hi doctor ko dikhayein",
    hint: "Isse kal tak na taalein.",
    bar: palette.orange[500],
    text: palette.white,
    badge: "warning",
    icon: AlertTriangle,
  },
  see_doctor_soon: {
    label: "1–2 din mein doctor ko dikhayein",
    hint: "Tab tak neeche di gayi dekhbhaal karein.",
    bar: palette.amber[400],
    text: palette.amber[900],
    badge: "warning",
    icon: Stethoscope,
  },
  self_care: {
    label: "Abhi ghar par dekhbhaal kaafi hai",
    hint: "2–3 din mein aaram na ho to doctor ko dikhayein.",
    bar: palette.emerald[500],
    text: palette.white,
    badge: "success",
    icon: HeartPulse,
  },
};
