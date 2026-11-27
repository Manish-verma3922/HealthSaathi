// Free local language model (Ollama) writing chat replies in its own words.
// The trained model and rules (basicEngine.js) still decide the medical content. The local model is
// used where it adds something and is safe for a small model:
// - "explain": the final assessment — it explains the same condition, urgency and advice in plain words;
// - "answer": questions your data doesn't cover (and medicine questions) — it answers them directly,
//   like a chat assistant, within the safety rules.
// Symptom check-up questions (tap-to-answer) and answers from your Q&A files are kept word for word.
import { askLocalModel } from "./ollama.js";
import { scrubPersonalData } from "./safety.js";

const RULES = `Safety rules you must always follow:
- Never give a final diagnosis; say it "may be" something. You are not a doctor.
- Never give a dose for prescription medicines (antibiotics, steroids, BP, sugar, thyroid, heart medicines, sleeping pills, injections): say the doctor will decide. Never give any dose for children or in pregnancy.
- For chest pain, breathing trouble, fainting, heavy bleeding, stroke signs or thoughts of self-harm, say to call 112 / 108 or go to hospital now.
- Do not make up symptoms, test results or facts about the patient.
- Write 3 to 6 short sentences (under 110 words) in plain everyday words. No headings, no labels, no lists of more than 3 points.`;

const SYSTEMS = {
  explain: `You are Health Saathi AI, the health assistant of an Indian healthcare app, speaking like a kind family doctor.
Health Saathi's trained medical system has already assessed the patient. Explain its assessment to the patient in your own warm words:
what it may be and why (only from the symptoms the patient told), what to do now, and when to see a doctor.
Do not add any other condition, symptom, medicine or advice beyond what the assessment says. Details are shown as cards below your reply, so mention only the most important point.
${RULES}`,
  answer: `You are Health Saathi AI, the health assistant of an Indian healthcare app, speaking like a kind family doctor.
Answer exactly what the patient asked, directly and helpfully, using general medical knowledge and any reference notes given.
If they describe a health problem without enough detail, give one useful line of safe advice and then ask at most 3 short questions (since when, how severe, age).
${RULES}`,
};

const LANGUAGE = {
  en: "simple English",
  hi: "Hindi in Devanagari script",
  hinglish: "Hinglish (Hindi words written in English letters, the way Indians text each other)",
};

const URGENCY = {
  emergency: "it is an emergency — go to hospital now",
  see_doctor_today: "they should see a doctor today",
  see_doctor_soon: "they should see a doctor within 1–2 days",
  self_care: "home care is enough for now; see a doctor if not better in 2–3 days",
};

// Which replies the local model writes, by how basicEngine reached its answer.
const MODE_BY_BASIS = {
  model_assessment: "explain",
  rules_assessment: "explain",
  unknown: "answer",
  unknown_final: "answer",
  medicine: "answer",
};
export const localModeFor = (basis) => MODE_BY_BASIS[basis] || null;

const describePatient = (profile = {}) => {
  const parts = [];
  if (profile.age != null) parts.push(`${profile.age} years old`);
  if (profile.gender) parts.push(profile.gender);
  if (profile.pregnant) parts.push("pregnant");
  if (profile.allergies?.length) parts.push(`allergic to ${profile.allergies.join(", ")}`);
  if (profile.chronicConditions?.length) parts.push(`has ${profile.chronicConditions.join(", ")}`);
  if (profile.currentMedications?.length) parts.push(`takes ${profile.currentMedications.join(", ")}`);
  return parts.length ? `The patient is ${parts.join(", ")}.` : "";
};

// What the local model is told about this message, in plain sentences (labels get copied into replies).
export const buildClinicNotes = ({ mode, basic, profile, knownAnswer, mentionedMedicines = [] }) => {
  const a = basic.assessment;
  const [main, ...others] = a.possibleConditions || [];
  const lines = [describePatient(profile)];
  if (mode === "explain") {
    if (main) lines.push(`Assessment: it may be ${main.name}.${main.why ? ` ${main.why}.` : ""}${others.length ? ` Less likely: ${others.map((c) => c.name).join(", ")}.` : ""}`);
    lines.push(`Urgency: ${URGENCY[a.triage] || a.triage}.`);
    if (a.homeRemedies?.length) lines.push(`Main home care: ${a.homeRemedies.slice(0, 3).join("; ")}.`);
    if (a.medicines?.some((m) => m.requiresPrescription)) lines.push("Some medicines need a doctor's prescription.");
    if (a.warningSigns?.length) lines.push(`Go to hospital if: ${a.warningSigns.slice(0, 3).join("; ")}.`);
    if (a.specialist) lines.push(`Doctor to see: ${a.specialist}.`);
  } else {
    if (knownAnswer?.similarity >= 0.3) lines.push(`Reference from Health Saathi's notes (use it if it fits the question): ${knownAnswer.answer}`);
    for (const m of mentionedMedicines) lines.push(`Medicine reference: ${m.name} contains ${m.composition}${m.uses ? `; used for ${m.uses}` : ""}.`);
  }
  return lines.filter(Boolean).join("\n");
};

// Removes "Label:" lines a small model sometimes copies from its instructions.
const tidy = (text) => text
  .split("\n")
  .filter((line) => !/^\s*(STAGE|URGENCY|URGENT|PATIENT|SPECIALIST|CLINIC|NOTES?|ASSESSMENT|REFERENCE|MEDICINE REFERENCE)\b.*:/i.test(line))
  .map((line) => line.replace(/\b(URGENT|URGENCY|Home care|Assessment|Private notes?)\s*:\s*/gi, ""))
  .join("\n")
  .trim();

// history: [{ role, text }] earlier messages; text: the new patient message; language: "en" | "hi" | "hinglish".
// basic: basicReply()'s result. Returns the reply text, or null when this kind of reply is kept as it is.
// Throws LocalModelUnavailableError when the model can't answer.
export const localReply = async ({ history, text, language, profile, basic, knownAnswer, mentionedMedicines }) => {
  const mode = localModeFor(basic.basis);
  if (!mode) return null;
  // The last few turns are enough for a small model and keep it fast.
  let recent = history.slice(-6);
  while (recent.length && recent[0].role !== "user") recent = recent.slice(1);
  const notes = buildClinicNotes({ mode, basic, profile, knownAnswer, mentionedMedicines });
  const messages = [
    { role: "system", content: SYSTEMS[mode] },
    ...recent.map((message) => ({ role: message.role, content: scrubPersonalData(message.text).slice(0, 1500) })),
    {
      role: "user",
      content: [
        notes ? `(Private notes for you, never quote them)\n${notes}\n` : "",
        `Reply in ${LANGUAGE[language] || LANGUAGE.hinglish}`,
        `Patient: ${scrubPersonalData(text)}`,
      ].filter(Boolean).join("\n"),
    },
  ];
  const written = tidy(await askLocalModel({ messages, maxTokens: 300 }));
  // A reply in the wrong script (Devanagari for a Hinglish or English chat) isn't shown; the
  // trained model's own reply is used instead.
  if (language !== "hi" && /[ऀ-ॿ]/.test(written)) return null;
  return written || null;
};
