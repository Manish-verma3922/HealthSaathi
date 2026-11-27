import { Baby, Bone, Brain, Ear, Eye, HeartPulse, Smile, Stethoscope, Users } from "lucide-react";

export const feeOptions = [
  { label: "Any price", value: "" },
  { label: "Under ₹500", value: "under500" },
  { label: "₹500 – 700", value: "500-700" },
  { label: "₹701 – 1,000", value: "701-1000" },
  { label: "Over ₹1,000", value: "above1000" },
];

export const experienceOptions = [
  { label: "Any", value: "" },
  { label: "0 – 5 yrs", value: "0-5" },
  { label: "6 – 10 yrs", value: "6-10" },
  { label: "11 – 15 yrs", value: "11-15" },
  { label: "15+ yrs", value: "15+" },
];

export const sortOptions = [
  ["", "Recommended"],
  ["fee-low", "Fee: low to high"],
  ["fee-high", "Fee: high to low"],
  ["experience-high", "Most experienced"],
  ["experience-low", "Least experienced"],
  ["rating", "Top rated"],
];

const specialtyIcons = [
  [/neuro/i, Brain],
  [/pediat|child/i, Baby],
  [/cardio|heart/i, HeartPulse],
  [/derma|skin/i, Smile],
  [/ortho|bone/i, Bone],
  [/\bent\b|ear/i, Ear],
  [/ophthal|eye/i, Eye],
  [/gyn/i, Users],
];
export const iconForSpecialty = (name) => specialtyIcons.find(([pattern]) => pattern.test(name))?.[1] ?? Stethoscope;
