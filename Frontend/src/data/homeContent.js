import {
  Activity,
  Bandage,
  HeartPulse,
  Pill,
  ShieldCheck,
  Stethoscope,
  Truck,
  UserRound,
} from "lucide-react";

export const medicineCategories = [
  { name: "Pain Relief", icon: Bandage, color: "rose" },
  { name: "Cold & Fever", icon: Activity, color: "amber" },
  { name: "Vitamins", icon: HeartPulse, color: "emerald" },
  { name: "Digestive Care", icon: Pill, color: "violet" },
];

export const serviceHighlights = [
  {
    title: "Find a doctor",
    description: "Browse sample specialists and compare consultation details.",
    icon: Stethoscope,
    href: "/doctors",
    label: "Explore doctors",
    color: "blue",
  },
  {
    title: "Pharmacy delivery",
    description: "Search sample medicines and review the delivery options.",
    icon: Truck,
    href: "/medicines",
    label: "Browse medicines",
    color: "teal",
  },
  {
    title: "Your care, together",
    description: "A single place to explore healthcare services and support.",
    icon: UserRound,
    href: "/about",
    label: "About Health Saathi",
    color: "violet",
  },
];

export const howItWorksSteps = [
  {
    number: "01",
    title: "Find what you need",
    description: "Search medicines or explore healthcare services.",
  },
  {
    number: "02",
    title: "Choose your option",
    description: "Review pharmacy and delivery details before continuing.",
  },
  {
    number: "03",
    title: "Confirm your request",
    description: "The current prototype demonstrates the flow with sample data.",
  },
];

export const trustPoints = [
  {
    title: "Your choice comes first",
    description: "Review delivery details and choose the option that suits you.",
    icon: ShieldCheck,
  },
  {
    title: "Clear prototype labels",
    description: "Sample listings are identified; they are not live inventory.",
    icon: HeartPulse,
  },
];
