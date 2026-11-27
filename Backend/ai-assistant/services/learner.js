// Learns from doctors on the platform. After a consultation is completed, it reads the
// patient's reason for the visit, the consultation chat, the doctor's diagnosis,
// prescription and advice, keeps an anonymised case, and updates what doctors usually do
// for that condition (AiInsight). A pattern reaches patients only once enough different
// doctors agree, or an admin approves it.
import Appointment from "../../models/Appointment.js";
import ConsultationMessage from "../../models/ConsultationMessage.js";
import PatientProfile from "../../models/PatientProfile.js";
import AiLearningCase from "../models/AiLearningCase.js";
import AiInsight from "../models/AiInsight.js";
import { aiConfig } from "../config.js";
import { askClaudeForJson, ClaudeUnavailableError } from "./claude.js";
import { scrubPersonalData } from "./safety.js";
import { conditionKey, extractSymptoms } from "./symptoms.js";
import { retrain } from "./training.js";
import { runChatLearning } from "./chatLearner.js";
import { isJobLeader } from "../../utils/jobLock.js";

const EXTRACT_PROMPT = `You read one completed doctor–patient consultation from an Indian telehealth platform and extract an anonymised teaching case for a health assistant.
Rules:
- Never include names, phone numbers, addresses, dates, or anything that could identify the patient or doctor.
- "symptoms": the patient's symptoms as short lowercase English words (e.g. "fever", "dry cough", "burning urination").
- "doctorDiagnosis": the diagnosis exactly as the doctor stated or clearly implied it; empty string if the doctor did not give one. Do not invent a diagnosis.
- "standardCondition": the common medical name for that diagnosis in English (e.g. "Viral fever", "Acute gastritis", "Urinary tract infection"); empty if no diagnosis.
- "advice": up to 6 short, general pieces of advice the doctor gave that would help other patients with the same condition (diet, rest, tests, warning signs, how to take medicines). Leave out anything specific to this one person.
- "useful": false if the consultation is too short, off-topic, or not medically meaningful.`;

const EXTRACT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["useful", "symptoms", "doctorDiagnosis", "standardCondition", "advice"],
  properties: {
    useful: { type: "boolean" },
    symptoms: { type: "array", items: { type: "string" } },
    doctorDiagnosis: { type: "string" },
    standardCondition: { type: "string" },
    advice: { type: "array", items: { type: "string" } },
  },
};

const ageBand = (dateOfBirth, at) => {
  if (!dateOfBirth) return "";
  const age = Math.floor((new Date(at) - new Date(dateOfBirth)) / (365.25 * 24 * 3600 * 1000));
  if (age < 13) return "0-12";
  if (age < 18) return "13-17";
  if (age < 40) return "18-39";
  if (age < 60) return "40-59";
  return "60+";
};

const sentences = (text) => scrubPersonalData(text)
  .split(/(?<=[.!?\n])\s+/)
  .map((s) => s.trim())
  .filter((s) => s.length >= 10 && s.length <= 200)
  .slice(0, 6);

const extractWithClaude = async ({ appointment, messages }) => {
  const transcript = messages
    .filter((m) => m.kind === "text" && m.text)
    .slice(0, 60)
    .map((m) => `${m.senderRole === "doctor" ? "Doctor" : "Patient"}: ${scrubPersonalData(m.text).slice(0, 600)}`)
    .join("\n");
  const prescription = appointment.ePrescription?.items?.map((item) => `${item.name} ${item.dosage || ""} ${item.frequency || ""}`.trim()).join("; ");
  const content = [
    `Reason for visit: ${scrubPersonalData(appointment.patientNote) || "not given"}`,
    `Doctor's diagnosis on the prescription: ${appointment.ePrescription?.diagnosis || "not given"}`,
    `Prescribed: ${prescription || "nothing"}`,
    `Doctor's closing note: ${scrubPersonalData(appointment.doctorNote) || "none"}`,
    `Chat transcript:\n${transcript || "(no chat)"}`,
  ].join("\n\n");
  return askClaudeForJson({
    system: EXTRACT_PROMPT,
    messages: [{ role: "user", content }],
    schema: EXTRACT_SCHEMA,
    maxTokens: 4000,
    effort: "low",
  });
};

const learnFromAppointment = async (appointment) => {
  const messages = await ConsultationMessage.find({ appointment: appointment._id }).sort({ _id: 1 }).limit(80).lean();
  const patientText = [appointment.patientNote, ...messages.filter((m) => m.senderRole === "patient" && m.kind === "text").map((m) => m.text)].join("\n");

  let symptoms = extractSymptoms(patientText);
  let diagnosis = appointment.ePrescription?.diagnosis?.trim() || "";
  let standard = "";
  let advice = sentences(appointment.doctorNote || "");
  let extractedBy = "rules";

  if (aiConfig().claudeEnabled) {
    try {
      const extracted = await extractWithClaude({ appointment, messages });
      if (!extracted.useful) return { status: "skipped", skipReason: "Not medically meaningful" };
      symptoms = [...new Set([...symptoms, ...extracted.symptoms.map((s) => s.toLowerCase().trim()).filter(Boolean)])].slice(0, 20);
      diagnosis = diagnosis || extracted.doctorDiagnosis.trim();
      standard = extracted.standardCondition.trim();
      if (extracted.advice.length) advice = extracted.advice.map((a) => scrubPersonalData(a).slice(0, 200)).slice(0, 6);
      extractedBy = "claude";
    } catch (error) {
      if (!(error instanceof ClaudeUnavailableError)) throw error;
    }
  }

  if (!diagnosis) return { status: "skipped", skipReason: "Doctor gave no diagnosis" };

  const profile = appointment.member ? null : await PatientProfile.findOne({ user: appointment.patient }).select("dateOfBirth gender").lean();
  return {
    status: "learned",
    diagnosis: diagnosis.slice(0, 300),
    conditionKey: conditionKey(standard || diagnosis),
    symptoms,
    medicines: (appointment.ePrescription?.items || []).map((item) => ({
      name: item.name, dosage: item.dosage, frequency: item.frequency, durationDays: item.durationDays, instructions: item.instructions,
    })),
    advice,
    ageBand: profile ? ageBand(profile.dateOfBirth, appointment.scheduledAt) : "",
    gender: profile?.gender || "",
    extractedBy,
    displayName: standard || diagnosis,
  };
};

const tally = (values) => {
  const counts = new Map();
  for (const value of values) {
    const key = String(value || "").trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
};

// Recompute one condition's insight from all of its learned cases.
export const rebuildInsight = async (key, displayName) => {
  const cases = await AiLearningCase.find({ conditionKey: key, status: "learned" }).lean();
  if (!cases.length) return null;
  const config = aiConfig();
  const doctorCount = new Set(cases.map((c) => String(c.doctor))).size;

  // Medicines are grouped by name; the most common dosage/frequency is kept.
  const medicineGroups = new Map();
  for (const item of cases.flatMap((c) => c.medicines || [])) {
    const name = String(item.name || "").trim();
    if (!name) continue;
    const id = name.toLowerCase();
    if (!medicineGroups.has(id)) medicineGroups.set(id, { name, items: [] });
    medicineGroups.get(id).items.push(item);
  }
  const mostCommon = (values) => tally(values)[0]?.name || "";
  const medicines = [...medicineGroups.values()].map(({ name, items }) => ({
    name,
    count: items.length,
    dosage: mostCommon(items.map((i) => i.dosage)),
    frequency: mostCommon(items.map((i) => i.frequency)),
    durationDays: Number(mostCommon(items.map((i) => i.durationDays))) || undefined,
  })).sort((a, b) => b.count - a.count).slice(0, 12);

  const existing = await AiInsight.findOne({ conditionKey: key });
  const autoStatus = doctorCount >= config.trustMinDoctors && cases.length >= config.trustMinCases ? "trusted" : "learning";
  const status = existing?.reviewedAt ? existing.status : autoStatus;

  return AiInsight.findOneAndUpdate(
    { conditionKey: key },
    {
      $set: {
        condition: existing?.condition || displayName || cases[0].diagnosis,
        caseCount: cases.length,
        doctorCount,
        symptoms: tally(cases.flatMap((c) => c.symptoms)).slice(0, 15),
        medicines,
        advice: tally(cases.flatMap((c) => c.advice)).slice(0, 10),
        ageBands: tally(cases.map((c) => c.ageBand)),
        status,
        lastLearnedAt: new Date(),
      },
    },
    { upsert: true, returnDocument: "after" },
  );
};

let running = false;

// Learn from completed consultations not seen yet. Returns counts for the admin panel.
export const runLearning = async ({ limit = 40 } = {}) => {
  if (running) return { processed: 0, learned: 0, skipped: 0, busy: true };
  running = true;
  const summary = { processed: 0, learned: 0, skipped: 0, failed: 0 };
  try {
    const seen = await AiLearningCase.distinct("appointment");
    const appointments = await Appointment.find({
      _id: { $nin: seen },
      status: "completed",
      $or: [{ "ePrescription.issuedAt": { $exists: true } }, { doctorNote: { $nin: ["", null] } }],
    }).sort({ completedAt: 1 }).limit(limit).lean();

    const touched = new Map();
    for (const appointment of appointments) {
      summary.processed += 1;
      try {
        const result = await learnFromAppointment(appointment);
        const { displayName, ...fields } = result;
        await AiLearningCase.create({ appointment: appointment._id, doctor: appointment.doctor, ...fields });
        if (result.status === "learned") {
          summary.learned += 1;
          touched.set(result.conditionKey, displayName);
        } else {
          summary.skipped += 1;
        }
      } catch (error) {
        summary.failed += 1;
        console.error(`AI learning failed for appointment ${appointment._id}:`, error.message);
      }
    }
    for (const [key, name] of touched) await rebuildInsight(key, name);
    // New doctor patterns: retrain the assistant's model so patients benefit right away.
    if (touched.size) await retrain().catch((error) => console.error("AI model training failed:", error.message));
    return summary;
  } finally {
    running = false;
  }
};

let timer = null;

// Starts the background learner (call once after the database connects).
export const startAiLearning = () => {
  if (timer) return;
  const minutes = Math.max(5, aiConfig().learnEveryMinutes);
  const tick = () => runLearning().then((summary) => {
    if (summary.learned) console.log(`AI assistant learned from ${summary.learned} new consultation(s).`);
  }).catch((error) => console.error("AI learning run failed:", error.message))
    // Then its own chats with patients (needs the local model, Ollama).
    .then(() => runChatLearning())
    .then((summary) => {
      if (summary.learned) console.log(`AI assistant learned ${summary.learned} answer(s) from ${summary.chats} chat(s).`);
    })
    .catch((error) => console.error("AI chat learning failed:", error.message));
  // With several API copies running, only the one holding the job lock learns.
  const guardedTick = () => (isJobLeader() ? tick() : undefined);
  setTimeout(guardedTick, 15_000).unref();
  timer = setInterval(guardedTick, minutes * 60_000);
  timer.unref();
};

export const stopAiLearning = () => {
  if (timer) clearInterval(timer);
  timer = null;
};
