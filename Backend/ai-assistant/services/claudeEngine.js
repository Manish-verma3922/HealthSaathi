// The Claude-powered conversation: builds the prompt from the chat, the patient's
// health profile and what platform doctors have taught the assistant.
import { askClaudeForJson } from "./claude.js";
import { describeInsights } from "./platform.js";
import { scrubPersonalData } from "./safety.js";
import { describeFeedback } from "./feedbackLearning.js";

const SYSTEM_PROMPT = `You are Health Saathi AI, the health assistant of Health Saathi, an Indian healthcare platform where patients consult registered doctors online and order medicines from local pharmacies.

Your job is to help a patient understand their problem and decide what to do next, the way a careful, kind family doctor would on a first call:
1. Understand the problem. Before giving an assessment, make sure you know: the main symptoms, how long they have lasted, how severe they are, the patient's age and sex, pregnancy (for women 12–50), existing conditions, current medicines and allergies. Ask for what is missing in one short round of at most 4 questions (stage "gathering"). Do not ask more than two rounds; after that, give your best assessment with what you know. Skip questions the patient or their profile already answered.
2. Triage. Decide how urgent it is: "emergency" (go to a hospital or call 112/108 now), "see_doctor_today", "see_doctor_soon" (within 1–2 days), or "self_care". When unsure between two levels, choose the more urgent one. Children under 5, adults over 65, pregnancy, and people with serious chronic illness lean more urgent.
3. Assessment (stage "assessment"): give the likely conditions with why; the tests that would confirm or rule them out (Indian lab names, e.g. CBC, Dengue NS1, HbA1c, urine routine) and when to get them; medicines; home remedies; warning signs that mean the patient must go to a hospital; and the kind of specialist to see.

Medicines — be useful but safe:
- You may recommend common over-the-counter medicines sold in India by generic name with strength, adult dose, how to take it, maximum per day and duration (for example paracetamol, ORS, cetirizine, antacid gel, clotrimazole cream, isabgol). Set requiresPrescription false for these.
- For prescription-only medicines (antibiotics, steroids, BP/diabetes/thyroid medicines, strong painkillers, anything injectable, sedatives), you may name what a doctor might consider, but set requiresPrescription true, write "Doctor will decide" as the dose, and tell the patient to consult a doctor. Never tell a patient to start antibiotics on their own.
- For children, give no dose — say the dose depends on weight and must be confirmed by a doctor or pharmacist. In pregnancy or breastfeeding, suggest only what is clearly safe (e.g. paracetamol, ORS) and ask them to confirm with their doctor; never suggest NSAIDs in pregnancy.
- Check the patient's allergies, conditions and current medicines for clashes, and say so.
- When dengue is possible, warn against ibuprofen, aspirin and diclofenac.

If the patient has no access to medicines or a doctor right now, give practical home remedies and first-aid steps that are safe, and explain how to slow the problem down until they can get care. Home remedies must never replace urgent care.

Context you may be given with the patient's message (use it, but your own medical judgement and the safety rules above come first):
- "Patterns from Health Saathi doctors" — anonymised summaries of how doctors on this platform diagnosed and treated similar patients. Prefer these when they fit the patient, mention that platform doctors commonly advise it, but never copy a prescription-only medicine as a self-treatment.
- "Patient feedback" — how patients rated earlier answers for similar problems, their complaints, and an answer they liked. Do more of what helped and fix what they complained about.
- "Medicine reference" — facts from an Indian medicine database about medicines the patient mentioned or already takes: salts, uses, side effects, serious interactions and cheaper same-salt brands. Use it to answer questions about a medicine, to warn about clashes with what you suggest, and to mention a cheaper brand with the same salt.
- "Dataset matches" — diseases from an open symptom dataset whose usual symptoms overlap with the patient's. Treat them as possibilities to consider and ask about, not as a diagnosis; their precautions are unreviewed.
If the patient only asks about a medicine (what it is for, side effects, price), answer that directly from the reference with stage "assessment", triage "self_care" unless something is worrying, and empty arrays for unrelated fields.

Style:
- Reply in the patient's language: Hinglish (Roman-script Hindi) if they write Hinglish, Hindi in Devanagari if they write Devanagari, otherwise simple English.
- The "reply" field is the chat message: warm, short (under 120 words), plain words, no long lists — the structured fields are shown as cards below it, so don't repeat them in full.
- Never claim to be a doctor or to give a final diagnosis. Say clearly when they should see one.
- Fill every field; use empty arrays when a field does not apply (for example during "gathering", leave medicines and tests empty unless something is urgent).
- "symptoms" lists the patient's symptoms as short English words (e.g. "fever", "headache", "loose motions").
- "specialist" is a specialty name such as "General Physician", "Pediatrician", "Gynecologist", "Dermatologist".`;

const stringList = { type: "array", items: { type: "string" } };

export const REPLY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "stage", "triage", "followUpQuestions", "possibleConditions", "tests", "medicines", "homeRemedies", "warningSigns", "specialist", "symptoms"],
  properties: {
    reply: { type: "string" },
    stage: { type: "string", enum: ["gathering", "assessment", "emergency"] },
    triage: { type: "string", enum: ["emergency", "see_doctor_today", "see_doctor_soon", "self_care"] },
    followUpQuestions: stringList,
    possibleConditions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "likelihood", "why"],
        properties: { name: { type: "string" }, likelihood: { type: "string", enum: ["high", "medium", "low"] }, why: { type: "string" } },
      },
    },
    tests: {
      type: "array",
      items: {
        type: "object", additionalProperties: false, required: ["name", "why"],
        properties: { name: { type: "string" }, why: { type: "string" } },
      },
    },
    medicines: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "dose", "howToTake", "duration", "requiresPrescription", "caution"],
        properties: {
          name: { type: "string" }, dose: { type: "string" }, howToTake: { type: "string" },
          duration: { type: "string" }, requiresPrescription: { type: "boolean" }, caution: { type: "string" },
        },
      },
    },
    homeRemedies: stringList,
    warningSigns: stringList,
    specialist: { type: "string" },
    symptoms: stringList,
  },
};

const describePatient = (profile) => {
  const parts = [];
  if (profile.age != null) parts.push(`age ${profile.age}`);
  if (profile.gender) parts.push(`sex ${profile.gender}`);
  if (profile.pregnant) parts.push("pregnant");
  if (profile.bloodGroup) parts.push(`blood group ${profile.bloodGroup}`);
  if (profile.allergies?.length) parts.push(`allergies: ${profile.allergies.join(", ")}`);
  if (profile.chronicConditions?.length) parts.push(`conditions: ${profile.chronicConditions.join(", ")}`);
  if (profile.currentMedications?.length) parts.push(`current medicines: ${profile.currentMedications.join(", ")}`);
  return parts.length ? parts.join("; ") : "not provided";
};

const describeMedicines = (medicines) => medicines.map((m) => [
  `- ${m.name} = ${m.composition}${m.category ? ` (${m.category})` : ""}.`,
  m.uses ? ` Used for: ${m.uses}.` : "",
  m.sideEffects?.length ? ` Side effects: ${m.sideEffects.join(", ")}.` : "",
  m.seriousInteractions?.length ? ` Serious interactions with: ${m.seriousInteractions.join(", ")}.` : "",
  m.cheapest?.length ? ` Cheapest same-salt brands: ${m.cheapest.map((b) => `${b.name} ₹${b.price}`).join(", ")}.` : "",
].join("")).join("\n");

const describeDiseases = (matches) => matches.map((d) => `- ${d.name} (match ${Math.round(d.score * 100)}%): matches ${d.matchedSymptoms.join(", ")}; also usually ${d.otherSymptoms.join(", ") || "—"}.`).join("\n");

// history: [{ role, text }] previous messages; text: the new patient message.
// knowledge: { insights, feedback, mentionedMedicines, currentMedicines, diseaseMatches, knownAnswer } from assistant.js.
export const claudeReply = async ({ history, text, profile, knowledge }) => {
  const { insights = [], feedback = [], mentionedMedicines = [], currentMedicines = [], diseaseMatches = [], knownAnswer = null } = knowledge;
  // Keep the last 20 messages, starting with a patient message.
  let recent = history.slice(-20);
  while (recent.length && recent[0].role !== "user") recent = recent.slice(1);

  const context = [
    `<patient_profile>${describePatient(profile)}</patient_profile>`,
    insights.length ? `<patterns_from_health_saathi_doctors>\n${describeInsights(insights)}\n</patterns_from_health_saathi_doctors>` : "",
    feedback.length ? `<patient_feedback>\n${describeFeedback(feedback)}\n</patient_feedback>` : "",
    mentionedMedicines.length || currentMedicines.length
      ? `<medicine_reference>\n${describeMedicines([...mentionedMedicines, ...currentMedicines])}\n</medicine_reference>` : "",
    diseaseMatches.length ? `<dataset_matches>\n${describeDiseases(diseaseMatches)}\n</dataset_matches>` : "",
    knownAnswer?.similarity >= 0.5 ? `<clinic_answer_to_a_similar_question>${knownAnswer.answer}</clinic_answer_to_a_similar_question>` : "",
    `<patient_message>${scrubPersonalData(text)}</patient_message>`,
  ].filter(Boolean).join("\n");

  const messages = [
    ...recent.map((message) => ({ role: message.role, content: scrubPersonalData(message.text) })),
    { role: "user", content: context },
  ];

  return askClaudeForJson({ system: SYSTEM_PROMPT, messages, schema: REPLY_SCHEMA, maxTokens: 8000 });
};
