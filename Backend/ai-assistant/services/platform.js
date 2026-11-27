// Links the assistant's answer to the rest of Health Saathi: what platform doctors
// have learned, medicines in stock, and listed doctors of the right specialty.
import Medicine from "../../models/Medicine.js";
import DoctorProfile from "../../models/DoctorProfile.js";
import AiInsight, { USABLE_INSIGHT_STATUSES } from "../models/AiInsight.js";
import { normaliseText } from "./symptoms.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Trusted insights whose symptoms or condition name overlap with what the patient described.
export const findRelevantInsights = async ({ symptoms = [], text = "", limit = 4 }) => {
  const insights = await AiInsight.find({ status: { $in: USABLE_INSIGHT_STATUSES } })
    .sort({ caseCount: -1 })
    .limit(300)
    .lean();
  const value = ` ${normaliseText(text)} `;
  const wanted = new Set(symptoms);
  return insights
    .map((insight) => {
      const total = insight.caseCount || 1;
      let score = 0;
      for (const symptom of insight.symptoms || []) {
        if (wanted.has(symptom.name)) score += symptom.count / total;
      }
      if (insight.conditionKey && value.includes(` ${insight.conditionKey} `)) score += 2;
      return { insight, score };
    })
    .filter((item) => item.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.insight);
};

// A short, plain-text summary of insights for Claude to read.
export const describeInsights = (insights) => insights.map((insight) => {
  const symptoms = insight.symptoms.slice(0, 8).map((s) => `${s.name} (${s.count})`).join(", ");
  const medicines = insight.medicines.slice(0, 6)
    .map((m) => `${m.name}${m.dosage ? ` ${m.dosage}` : ""}${m.frequency ? `, ${m.frequency}` : ""} — prescribed in ${m.count} of ${insight.caseCount} cases`)
    .join("; ");
  const advice = insight.advice.slice(0, 5).map((a) => a.name).join(" | ");
  return `- ${insight.condition}: ${insight.caseCount} consultations by ${insight.doctorCount} doctors. `
    + `Common symptoms: ${symptoms || "n/a"}. Medicines doctors chose: ${medicines || "none"}. Doctor advice: ${advice || "n/a"}.`;
}).join("\n");

// The first word(s) of a medicine name, e.g. "Paracetamol 500 mg" -> "paracetamol".
const medicineSearchTerm = (name) => normaliseText(name).split(" ").filter((word) => /^[a-z]{4,}$/.test(word))[0] || "";

export const attachProducts = async (medicines = []) => Promise.all(medicines.map(async (medicine) => {
  const term = medicineSearchTerm(medicine.name);
  if (!term) return { ...medicine, products: [] };
  const products = await Medicine.find({
    isActive: true,
    stockQuantity: { $gt: 0 },
    $or: [{ name: { $regex: escapeRegex(term), $options: "i" } }, { description: { $regex: `\\b${escapeRegex(term)}\\b`, $options: "i" } }],
  })
    .select("name price prescriptionRequired")
    .sort({ rating: -1 })
    .limit(2)
    .lean();
  return {
    ...medicine,
    products: products.map((product) => ({
      id: String(product._id), name: product.name, price: product.price, prescriptionRequired: product.prescriptionRequired,
    })),
  };
}));

// Up to three listed doctors whose specialization matches the suggested specialist.
export const findDoctors = async (specialist) => {
  const words = normaliseText(specialist).split(/\s|\//).filter((word) => word.length >= 4 && !["specialist", "doctor"].includes(word));
  const query = { isListed: true };
  if (words.length) query.specialization = { $regex: words.map(escapeRegex).join("|"), $options: "i" };
  let doctors = await DoctorProfile.find(query).select("name specialization consultationFee").sort({ rating: -1 }).limit(3).lean();
  if (!doctors.length && words.length) {
    doctors = await DoctorProfile.find({ isListed: true, specialization: { $regex: "general|physician", $options: "i" } })
      .select("name specialization consultationFee").sort({ rating: -1 }).limit(3).lean();
  }
  return doctors.map((doctor) => ({
    id: String(doctor._id), name: doctor.name, specialization: doctor.specialization, fee: doctor.consultationFee,
  }));
};
