// Decides how to answer one patient message:
// 1. emergency rules (always first), 2. Claude, 3. the trained model and rules — with the free
// local model (Ollama), when running, writing that answer in its own words,
// then links the answer to medicines in stock and doctors on the platform.
import { basicReply } from "./basicEngine.js";
import { claudeReply } from "./claudeEngine.js";
import { ClaudeUnavailableError } from "./claude.js";
import { localReply } from "./localEngine.js";
import { LocalModelUnavailableError } from "./ollama.js";
import { attachProducts, findDoctors, findRelevantInsights } from "./platform.js";
import { detectEmergency, EMERGENCY_NUMBERS } from "./safety.js";
import { conditionKey, detectLanguage, extractSymptoms } from "./symptoms.js";
import { findRelevantFeedback, isPoorlyRated } from "./feedbackLearning.js";
import {
  describeComposition, findCompositionForSuggestion, findInteractions, findMentionedMedicines, matchDiseases,
} from "./library.js";
import { answerFromModel } from "./training.js";
import { aiConfig } from "../config.js";

const FIRST_AID = {
  "Chest pain or pressure": "Mareez ko aaram se bithayein, tight kapde dheele karein, chalne-phirne na dein. Ambulance (108) ko call karein.",
  "Severe breathing difficulty": "Seedha baithayein, khidki kholein. Asthma inhaler ho to use karein. Turant hospital jaayein.",
  "Fainting or unconsciousness": "Mareez ko karwat (side) se litayein, muh mein kuch na daalein, saans check karte rahein.",
  "Seizure / fits": "Aas-paas ki cheezein hatayein, karwat se litayein, muh mein kuch na daalein, daura kitni der chala note karein.",
  "Possible stroke (face, arm or speech problem)": "Symptoms shuru hone ka time note karein — pehle 4 ghante bahut keemti hain. Kuch khilayein-pilayein nahi.",
  "Heavy bleeding": "Saaf kapde se ghav par zor se dabaa kar rakhein, hissa dil se upar uthayein.",
  "Thoughts of self-harm": "Aap akele nahi hain. Abhi Tele-MANAS 14416 par baat karein (24×7, free) ya kisi apne ko paas bulayein.",
  "Poisoning or overdose": "Ulti zabardasti na karwayein. Dawa/zeher ka packet saath le jaayein.",
  "Snake or animal bite": "Hissa hilayein nahi, tight na baandhein, kaatein ya choosein nahi. Turant hospital (anti-venom/anti-rabies) jaayein.",
  "Severe allergic reaction": "Adrenaline pen ho to use karein. Turant hospital jaayein.",
};

const clip = (value, max = 600) => String(value ?? "").slice(0, max);
const clipList = (list, max = 10) => (Array.isArray(list) ? list.slice(0, max) : []);

// Keep Claude's structured answer within sane sizes.
const tidyAssessment = (raw) => ({
  stage: raw.stage,
  triage: raw.triage,
  followUpQuestions: clipList(raw.followUpQuestions, 5).map((q) => clip(q, 300)),
  possibleConditions: clipList(raw.possibleConditions, 4).map((c) => ({ name: clip(c.name, 120), likelihood: c.likelihood, why: clip(c.why, 300) })),
  tests: clipList(raw.tests, 8).map((t) => ({ name: clip(t.name, 160), why: clip(t.why, 300) })),
  medicines: clipList(raw.medicines, 8).map((m) => ({
    name: clip(m.name, 120), dose: clip(m.dose, 200), howToTake: clip(m.howToTake, 200), duration: clip(m.duration, 120),
    requiresPrescription: Boolean(m.requiresPrescription), caution: clip(m.caution, 300),
  })),
  homeRemedies: clipList(raw.homeRemedies, 8).map((r) => clip(r, 300)),
  warningSigns: clipList(raw.warningSigns, 8).map((w) => clip(w, 300)),
  specialist: clip(raw.specialist, 80),
  symptoms: clipList(raw.symptoms, 15).map((s) => clip(s, 60).toLowerCase()),
});

export const AI_DISCLAIMER = "Ye AI ki jaankari hai, doctor ki salah ya diagnosis nahi. Koi bhi dawa shuru karne se pehle doctor ya pharmacist se poochein. Emergency mein 108 / 112 par call karein.";

// Whatever engine answered, prescription-only medicines never come with a self-start dose,
// and a reply that names one always sends the patient to a doctor. Every reply carries the disclaimer.
export const applyMedicineSafety = (assessment) => {
  if (!assessment) return assessment;
  const medicines = Array.isArray(assessment.medicines) ? assessment.medicines : [];
  assessment.medicines = medicines.map((medicine) => (medicine.requiresPrescription
    ? {
      ...medicine,
      dose: "Doctor tay karenge",
      howToTake: "Sirf doctor ki parchi (prescription) par lein",
      duration: "",
      caution: [medicine.caution, "Ye dawa bina prescription ke na lein."].filter(Boolean).join(" "),
    }
    : medicine));
  if (assessment.medicines.some((medicine) => medicine.requiresPrescription) && assessment.triage === "self_care") {
    assessment.triage = "see_doctor_soon";
  }
  assessment.disclaimer = AI_DISCLAIMER;
  return assessment;
};

const emergencyReply = (reasons, language) => {
  const steps = reasons.map((reason) => FIRST_AID[reason]).filter(Boolean);
  const reply = language === "en"
    ? `⚠️ **This may be an emergency (${reasons.join(", ")}).** Call **112** or **108** for an ambulance, or go to the nearest hospital right now. Do not wait for online advice.`
    : `⚠️ **Ye emergency ho sakti hai (${reasons.join(", ")}).** Abhi **112** ya ambulance ke liye **108** par call karein, ya turant nazdeeki hospital jaayein. Online salah ka intezaar na karein.`;
  return {
    text: reply,
    engine: "safety",
    assessment: {
      stage: "emergency",
      triage: "emergency",
      emergencyReasons: reasons,
      followUpQuestions: [],
      possibleConditions: [],
      tests: [],
      medicines: [],
      homeRemedies: steps,
      warningSigns: EMERGENCY_NUMBERS.map((item) => `${item.label}: ${item.number}`),
      specialist: "Emergency department",
      symptoms: [],
    },
  };
};

// Adds in-stock products, the salt's common uses and the cheapest brands with the same salt.
const enrichMedicines = async (medicines) => {
  const withProducts = await attachProducts(medicines);
  return Promise.all(withProducts.map(async (medicine) => {
    const composition = await findCompositionForSuggestion(medicine.name).catch(() => null);
    if (!composition) return medicine;
    const info = await describeComposition(composition);
    return {
      ...medicine,
      ...(!medicine.requiresPrescription && { alternatives: info.cheapest }),
      library: { interactions: info.interactions, saltKeys: info.saltKeys },
    };
  }));
};

// session: AiChatSession (with messages); text: new patient message;
// profile: { age, gender, pregnant, allergies, chronicConditions, currentMedications }.
export const respondToPatient = async ({ session, text, profile }) => {
  const history = session.messages.map((message) => ({ role: message.role, text: message.text }));
  const userTexts = [...history.filter((m) => m.role === "user").map((m) => m.text), text];
  const allText = userTexts.join("\n");
  const language = detectLanguage(allText);

  const safety = detectEmergency(text);
  if (safety.emergency) {
    const reply = emergencyReply(safety.reasons, language);
    reply.assessment.disclaimer = AI_DISCLAIMER;
    return reply;
  }

  const symptoms = extractSymptoms(allText);
  // Everything the assistant knows that may help: doctors' patterns, patient feedback,
  // the medicine library and the disease dataset. A failure in one never blocks the answer.
  const safely = (promise, label) => promise.catch((error) => {
    console.error(`AI assistant: could not load ${label}:`, error.message);
    return [];
  });
  // Medicines the patient takes: from their saved profile and anything named earlier in the chat.
  const takingText = [...(profile.currentMedications || []), ...userTexts.slice(0, -1)].join(" ");
  const [insights, feedback, mentionedMedicines, currentMedicines, diseaseMatches, knownAnswer] = await Promise.all([
    safely(findRelevantInsights({ symptoms, text: allText }), "learned insights"),
    safely(findRelevantFeedback({ symptoms }), "patient feedback"),
    safely(findMentionedMedicines(text), "medicine library"),
    safely(takingText.trim() ? findMentionedMedicines(takingText, 6) : Promise.resolve([]), "current medicines"),
    safely(matchDiseases({ text: allText, symptoms }), "disease dataset"),
    // Only the latest message is compared with your Q&A file.
    answerFromModel(text).catch((error) => {
      console.error("AI assistant: could not search your Q&A:", error.message);
      return null;
    }),
  ]);
  const knowledge = { insights, feedback, mentionedMedicines, currentMedicines, diseaseMatches, knownAnswer };

  let result;
  if (aiConfig().claudeEnabled) {
    try {
      const raw = await claudeReply({ history, text, profile, knowledge });
      const assessment = tidyAssessment(raw);
      assessment.symptoms = [...new Set([...assessment.symptoms, ...symptoms])];
      result = { text: clip(raw.reply, 4000) || "…", engine: "claude", assessment };
    } catch (error) {
      if (!(error instanceof ClaudeUnavailableError)) throw error;
    }
  }
  if (!result) {
    const basic = basicReply({ userTexts, patient: profile, insights, diseaseMatches, mentionedMedicines, knownAnswer });
    result = { text: basic.reply, engine: "basic", assessment: basic.assessment };
    // The free local model (if running) rewrites the reply in its own words from the same content.
    if (aiConfig().localEnabled) {
      try {
        const written = await localReply({ history, text, language, profile, basic, knownAnswer, mentionedMedicines });
        if (written) {
          result = { ...result, text: clip(written, 4000), engine: "local" };
          // It answered a question the trained model didn't recognise and asked its own questions,
          // so the generic tap-to-answer symptoms would only get in the way.
          if (basic.basis === "unknown") {
            Object.assign(result.assessment, { checkSymptoms: [], askDuration: false, followUpQuestions: [] });
          }
        }
      } catch (error) {
        if (!(error instanceof LocalModelUnavailableError)) throw error;
      }
    }
  }

  const { assessment } = result;
  assessment.learnedFrom = insights.map((i) => ({ condition: i.condition, cases: i.caseCount, doctors: i.doctorCount }));
  assessment.medicineInfo = mentionedMedicines.map(({ saltKeys, interactions, ...info }) => info);

  // Patients were unhappy with answers for this condition before: send them to a doctor sooner.
  const topCondition = conditionKey(assessment.possibleConditions?.[0]?.name || "");
  const poorlyRated = feedback.find((stat) => stat.conditionKey === topCondition && isPoorlyRated(stat));
  if (poorlyRated && assessment.triage === "self_care" && assessment.stage === "assessment") assessment.triage = "see_doctor_soon";

  if (assessment.stage !== "gathering" && assessment.triage !== "emergency") {
    const [medicines, doctors] = await Promise.all([
      enrichMedicines(assessment.medicines).catch(() => assessment.medicines),
      findDoctors(assessment.specialist).catch(() => []),
    ]);
    assessment.medicines = medicines.map(({ library, ...medicine }) => medicine);
    assessment.doctors = doctors;
    // Clashes between suggested medicines and ones the patient already takes or mentioned.
    const suggested = medicines.filter((m) => m.library).map((m) => ({ name: m.name, ...m.library }));
    assessment.interactionWarnings = findInteractions([...currentMedicines, ...mentionedMedicines], suggested);
  }
  if (assessment.triage === "emergency") {
    assessment.warningSigns = [...assessment.warningSigns, ...EMERGENCY_NUMBERS.map((item) => `${item.label}: ${item.number}`)];
  }
  applyMedicineSafety(assessment);
  return result;
};
