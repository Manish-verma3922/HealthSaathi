// Plain-language flags for home readings (general adult ranges; a doctor decides what is right for you).
const RANGES = {
  pulse: [[0, 50, "low"], [50, 101, "normal"], [101, 1e9, "high"]],
  spo2: [[0, 92, "low"], [92, 95, "watch"], [95, 101, "normal"]],
  temperature: [[0, 95, "low"], [95, 99.6, "normal"], [99.6, 100.4, "watch"], [100.4, 1e9, "high"]],
};

export const flagReading = (reading) => {
  if (reading.type === "bp") {
    const { systolic: s, diastolic: d } = reading;
    if (s >= 180 || d >= 120) return "very_high";
    if (s >= 140 || d >= 90) return "high";
    if (s >= 130 || d >= 80) return "watch";
    if (s < 90 || d < 60) return "low";
    return "normal";
  }
  if (reading.type === "sugar") {
    const v = reading.value;
    if (v < 70) return "low";
    if (reading.context === "fasting") return v >= 126 ? "high" : v >= 100 ? "watch" : "normal";
    if (v >= 300) return "very_high";
    return v >= 200 ? "high" : v >= 140 ? "watch" : "normal";
  }
  const range = RANGES[reading.type]?.find(([min, max]) => reading.value >= min && reading.value < max);
  return range?.[2] ?? "normal";
};

// Limits for what a person can type, per type.
export const VALUE_LIMITS = {
  sugar: [20, 700],
  weight: [1, 400],
  pulse: [20, 250],
  spo2: [50, 100],
  temperature: [90, 110],
};
