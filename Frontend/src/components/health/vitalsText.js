// Labels shared by the vitals page and the doctor's patient panel.
export const VITAL_TABS = [
  { type: "bp", label: "Blood pressure", unit: "mmHg", band: [80, 130], series: [{ key: "systolic", label: "Systolic (upper)", color: "#e11d48" }, { key: "diastolic", label: "Diastolic (lower)", color: "#4f46e5" }] },
  { type: "sugar", label: "Blood sugar", unit: "mg/dL", band: [70, 140], series: [{ key: "value", label: "Sugar", color: "#d97706" }] },
  { type: "weight", label: "Weight", unit: "kg", series: [{ key: "value", label: "Weight", color: "#0891b2" }] },
  { type: "pulse", label: "Pulse", unit: "bpm", band: [60, 100], series: [{ key: "value", label: "Pulse", color: "#db2777" }] },
  { type: "spo2", label: "Oxygen", unit: "%", band: [95, 100], series: [{ key: "value", label: "SpO₂", color: "#059669" }] },
  { type: "temperature", label: "Temperature", unit: "°F", band: [97, 99.5], series: [{ key: "value", label: "Temperature", color: "#ea580c" }] },
];

export const FLAG_STYLE = {
  normal: { label: "Normal", className: "bg-emerald-100 text-emerald-800" },
  watch: { label: "Slightly high", className: "bg-amber-100 text-amber-900" },
  high: { label: "High", className: "bg-orange-100 text-orange-900" },
  very_high: { label: "Very high", className: "bg-red-100 text-red-800" },
  low: { label: "Low", className: "bg-sky-100 text-sky-900" },
};

export const SUGAR_CONTEXT = { fasting: "Fasting", after_meal: "After meal", random: "Random" };

export const readingText = (reading) => (reading.type === "bp" ? `${reading.systolic}/${reading.diastolic}` : `${reading.value}`);
