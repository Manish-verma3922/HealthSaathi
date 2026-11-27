// Rule-based assistant used when Claude is not configured or is unavailable.
// It asks a round of questions first, then gives an assessment from the built-in
// knowledge base. Emergencies are handled before this runs (see assistant.js).
import { aiConfig } from "../config.js";
import { GENERIC_QUESTIONS } from "./knowledgeBase.js";
import {
  detectAge, detectChild, detectDurationDays, detectLanguage, detectPregnancy, extractSymptoms, matchConditions,
} from "./symptoms.js";

const TRIAGE_ORDER = ["self_care", "see_doctor_soon", "see_doctor_today", "emergency"];
const higherTriage = (a, b) => (TRIAGE_ORDER.indexOf(a) >= TRIAGE_ORDER.indexOf(b) ? a : b);
const NSAID = /ibuprofen|diclofenac|aspirin|naproxen|mefenamic/i;
const ENGLISH_WORDS = /\b(what|how|is|are|the|my|i|can|should|do|does|which|when|why|where|you|your|hello|hi|thanks|thank)\b/i;

const say = (language, hinglish, english) => (language === "en" ? english : hinglish);

// Offered as tap-to-answer choices when the patient hasn't said what's wrong yet.
const COMMON_SYMPTOMS = ["bukhar", "khansi", "sir dard", "pet dard", "ulti", "dast", "kamzori", "saans phoolna"];

// One- or two-word dataset advice that tells a patient nothing ("Medication", "Consult doctor").
const GENERIC_ADVICE = /^(consult (a |nearest )?(doctor|hospital)|medication|take medicines?|rest|follow up|seek medical (help|attention)|go to hospital|get proper sleep|exercise|keep calm|stop eating|eat healthy|have balanced diet)$/i;

const uniqueBy = (items, key) => {
  const seen = new Set();
  return items.filter((item) => {
    const value = key(item).toLowerCase();
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
};

// Adult doses are hidden for children, pregnancy and the elderly; NSAIDs are dropped in pregnancy.
const safeMedicines = (list, { child, pregnant, elderly }) => {
  let medicines = list;
  if (pregnant) medicines = medicines.filter((medicine) => !NSAID.test(medicine.name));
  if (!(child || pregnant || elderly)) return medicines;
  return medicines.map((medicine) => ({
    ...medicine,
    dose: medicine.requiresPrescription ? medicine.dose : "Umar/pregnancy ke hisaab se dose doctor ya pharmacist se confirm karein",
    caution: [medicine.caution, child ? "Bacchon ki dose wazan se tay hoti hai." : "", pregnant ? "Pregnancy mein koi bhi dawa doctor se pooch kar lein." : ""].filter(Boolean).join(" "),
  }));
};

// userTexts: every patient message so far (oldest first).
// patient: { age, gender, pregnant } from the session. insights: trusted learned patterns.
// diseaseMatches / mentionedMedicines: from the trained model and medicine library (library.js).
// knownAnswer: the closest question from your Q&A files ({ answer, answerEn, similarity }) or null.
export const basicReply = ({ userTexts, patient = {}, insights = [], diseaseMatches = [], mentionedMedicines = [], knownAnswer = null }) => {
  const allText = userTexts.join("\n");
  const language = detectLanguage(allText);
  const matches = matchConditions(allText);
  const duration = detectDurationDays(allText);
  const age = patient.age ?? detectAge(allText);
  const pregnant = Boolean(patient.pregnant) || detectPregnancy(allText);
  const child = age != null ? age < 12 : detectChild(allText);
  const elderly = age != null && age >= 65;
  const symptoms = extractSymptoms(allText);
  const firstTurn = userTexts.length <= 1;

  const base = {
    followUpQuestions: [], possibleConditions: [], tests: [], medicines: [], homeRemedies: [],
    warningSigns: [], specialist: "General Physician", symptoms, learnedFrom: [],
  };

  // A question about a medicine ("Dolo 650 kis kaam aati hai?"): answer from the medicine library.
  // Just naming a medicine during a symptom chat ("main warfarin leta hoon") continues the chat instead.
  const latest = userTexts[userTexts.length - 1];
  const asksAboutMedicine = /kis kaam|kya kaam|kya hai|kyu(n)? (di|li|leni|lete)|side ?effect|nuksan|nuksaan|use(d)? for|uses|what is|price|daam|kitne ki|safe hai|le sakte|le sakta|le sakti|alternative|sasta|substitute/i.test(latest);
  if (mentionedMedicines.length && (asksAboutMedicine || !matches.length)) {
    const lines = mentionedMedicines.map((m) => `**${m.name}** (${m.composition})${m.uses ? ` — ${m.uses}` : ""}.`);
    return {
      basis: "medicine",
      reply: [
        say(language, "Ye rahi dawa ki jaankari:", "Here is what I found about this medicine:"),
        ...lines,
        say(language,
          "Koi bhi dawa shuru ya band karne se pehle doctor ya pharmacist se zaroor poochein, khaaskar agar aap doosri dawa bhi le rahe hain.",
          "Please check with a doctor or pharmacist before starting or stopping any medicine, especially if you take other medicines."),
      ].join("\n\n"),
      assessment: { ...base, stage: "assessment", triage: "self_care" },
    };
  }

  // The latest message is (almost) a question from your Q&A files. A message with symptoms
  // needs a closer match, so "bukhar hai" still starts a check-up.
  const latestHasSymptoms = extractSymptoms(latest).length > 0;
  const needed = latestHasSymptoms ? Math.max(0.8, aiConfig().answerMinMatch) : aiConfig().answerMinMatch;
  if (knownAnswer && knownAnswer.similarity >= needed) {
    return {
      basis: "known_answer",
      // Short messages are hard to tell apart; give English only when the message clearly is English.
      reply: knownAnswer.answerEn && language === "en" && ENGLISH_WORDS.test(latest) ? knownAnswer.answerEn : knownAnswer.answer,
      assessment: { ...base, stage: "gathering", triage: "self_care" },
    };
  }

  // Use the trained model when the built-in knowledge has nothing, or the match comes from
  // your own training files / doctors.
  const modelTop = diseaseMatches[0];
  // Your data wins when it matches more symptoms than the built-in condition's keywords,
  // so common complaints ("bukhar, badan dard") still get the curated advice.
  const fromYou = modelTop && ["yours", "doctors"].includes(modelTop.source) && modelTop.score >= 0.5
    && modelTop.matchedSymptoms.length > (matches[0]?.score ?? 0);
  // Or the model matches 3+ symptoms — more than the built-in condition's keywords.
  const strong = modelTop && modelTop.score >= 0.3 && modelTop.matchedSymptoms.length >= 3
    && modelTop.matchedSymptoms.length > (matches[0]?.score ?? 0);
  if (modelTop && (!matches.length || fromYou || strong)) {
    const top = modelTop;
    // Symptoms in patients' words ("wazan kam", not "weight loss"); older models only have the raw names.
    const matched = top.matchedLabels ?? top.matchedSymptoms;
    const toAsk = (top.otherLabels ?? top.otherSymptoms).slice(0, 5);
    if (firstTurn) {
      return {
        basis: "model_questions",
        reply: say(language,
          "Samajh gaya. Sahi andaza lagane ke liye bataiye — inme se aur kya kya ho raha hai?",
          "Got it. To narrow it down, which of these do you also have?"),
        assessment: {
          ...base, stage: "gathering", triage: top.triage || "see_doctor_soon", specialist: top.specialist || base.specialist,
          followUpQuestions: [
            ...toAsk.map((symptom) => `Kya ${symptom} bhi hai?`),
            duration == null ? "Ye kitne din se hai?" : "",
            age == null ? "Mareez ki umar kya hai?" : "",
          ].filter(Boolean),
          checkSymptoms: toAsk,
          askDuration: duration == null,
        },
      };
    }
    const next = {
      self_care: say(language, "Neeche di gayi salah follow karein; 2–3 din mein aaram na ho to doctor ko dikhayein.", "Follow the advice below; if you don't feel better in 2–3 days, see a doctor."),
      see_doctor_today: say(language, "Aaj hi doctor ko dikhayein.", "Please see a doctor today."),
    }[top.triage] || say(language, "Sahi jaanch ke liye 1–2 din mein doctor ko dikhayein.", "Please see a doctor within 1–2 days.");
    return {
      basis: "model_assessment",
      reply: say(language,
        `Aapke bataye lakshan (${matched.slice(0, 5).join(", ")}) sabse zyada **${top.name}** se milte hain. Ye pakka diagnosis nahi hai. ${next}`,
        `Your symptoms (${matched.slice(0, 5).join(", ")}) match **${top.name}** most closely. This is not a diagnosis. ${next}`),
      assessment: {
        ...base,
        stage: "assessment",
        triage: top.triage || "see_doctor_soon",
        specialist: top.specialist || base.specialist,
        possibleConditions: diseaseMatches.map((d, index) => ({
          name: d.name, likelihood: index === 0 && d.score >= 0.7 ? "medium" : "low", why: `Milte lakshan: ${(d.matchedLabels ?? d.matchedSymptoms).join(", ")}`,
        })),
        medicines: safeMedicines(top.medicines || [], { child, pregnant, elderly }),
        homeRemedies: (top.precautions || []).filter((advice) => !GENERIC_ADVICE.test(advice.trim())).slice(0, 8),
        warningSigns: ["Saans lene mein dikkat", "Seene mein dard", "Behoshi ya bahut confusion", "Tez bukhar jo utar nahi raha"],
      },
    };
  }

  // Nothing recognisable yet: ask the patient to describe it.
  if (!matches.length) {
    if (firstTurn) {
      return {
        basis: "unknown",
        reply: say(language,
          "Main aapki madad karunga. Thoda detail mein bataiye — kya problem ho rahi hai, kab se, aur kitni tez hai?",
          "I'm here to help. Please tell me a bit more — what are you feeling, since when, and how severe is it?"),
        assessment: {
          ...base, stage: "gathering", triage: "self_care",
          followUpQuestions: ["Kya takleef hai? (jaise bukhar, dard, khansi)", ...GENERIC_QUESTIONS],
          checkSymptoms: COMMON_SYMPTOMS,
          askDuration: duration == null,
        },
      };
    }
    return {
      basis: "unknown_final",
      reply: say(language,
        "Aapke symptoms se main koi saaf pattern nahi pakad paa raha. Sahi jaanch ke liye ek General Physician se baat karna best rahega — neeche diye doctors se online consult kar sakte hain. Tab tak aaram karein, paani piyein, aur agar koi warning sign dikhe to turant hospital jaayein.",
        "I can't match these symptoms to a clear pattern. The safest next step is to talk to a General Physician — you can consult one of the doctors below online. Meanwhile rest, drink fluids, and go to a hospital if any warning sign appears."),
      assessment: {
        ...base, stage: "assessment", triage: "see_doctor_soon",
        warningSigns: ["Saans lene mein dikkat", "Seene mein dard", "Behoshi ya bahut confusion", "Tez bukhar jo utar nahi raha"],
      },
    };
  }

  const top = matches.slice(0, 2).map((match) => match.condition);
  const main = top[0];

  // First message: gather the details that change the advice.
  if (firstTurn && (duration == null || age == null)) {
    const questions = [...main.questions.slice(0, 2)];
    if (duration == null) questions.push("Ye kitne din se hai?");
    if (age == null) questions.push("Patient ki umar kya hai? Koi purani bimari (sugar, BP, asthma) ya dawa chal rahi hai?");
    questions.push("Kisi dawa se allergy hai?");
    return {
      basis: "rules_questions",
      reply: say(language,
        `Samajh gaya — ye ${main.nameHi} jaisa lag raha hai, par sahi salah dene ke liye kuch sawal:`,
        `Understood — this sounds like it could be ${main.name.toLowerCase()}. A few questions so I can advise you properly:`),
      assessment: {
        ...base,
        stage: "gathering",
        triage: main.triage,
        followUpQuestions: questions,
        askDuration: duration == null,
        possibleConditions: top.map((condition) => ({ name: condition.name, likelihood: "low", why: "Pehle sandesh ke hisaab se" })),
      },
    };
  }

  // Assessment.
  let triage = top.reduce((level, condition) => higherTriage(level, condition.triage), "self_care");
  if (duration != null && duration >= 3 && main.id === "viral_fever") triage = higherTriage(triage, "see_doctor_soon");
  if (duration != null && duration >= 7) triage = higherTriage(triage, "see_doctor_soon");
  if (child || pregnant || elderly) triage = higherTriage(triage, "see_doctor_soon");

  const medicines = safeMedicines(uniqueBy(top.flatMap((condition) => condition.medicines), (m) => m.name), { child, pregnant, elderly });

  const insight = insights[0];
  const learnedFrom = insights.map((item) => ({ condition: item.condition, cases: item.caseCount, doctors: item.doctorCount }));
  const avoidNotes = top.map((condition) => condition.avoid).filter(Boolean);

  const triageLine = {
    self_care: say(language, "Abhi ghar par dekhbhaal se aaram mil sakta hai.", "This can usually be managed at home for now."),
    see_doctor_soon: say(language, "1–2 din mein doctor ko zaroor dikhayein.", "Please see a doctor within 1–2 days."),
    see_doctor_today: say(language, "Aaj hi doctor ko dikhayein.", "Please see a doctor today."),
  }[triage];

  const lines = [
    say(language, `Aapke bataye symptoms ke hisaab se ye **${main.nameHi}** (${main.name}) ho sakta hai.`, `From what you've described, this is most likely **${main.name}**.`),
    triageLine,
    ...avoidNotes.map((note) => `⚠️ ${note}`),
    insight ? say(language,
      `Health Saathi ke ${insight.doctorCount} doctors ne aise ${insight.caseCount} cases mein jo salah di, wo bhi neeche shaamil hai.`,
      `Advice from ${insight.doctorCount} Health Saathi doctors across ${insight.caseCount} similar cases is included below.`) : "",
    say(language,
      "Neeche tests, dawa, gharelu nuskhe aur warning signs diye hain. Agar 2–3 din mein aaram na ho ya koi warning sign dikhe to doctor ko dikhayein.",
      "Tests, medicines, home remedies and warning signs are below. If you don't feel better in 2–3 days, or any warning sign appears, see a doctor."),
  ].filter(Boolean);

  return {
    basis: "rules_assessment",
    reply: lines.join("\n\n"),
    assessment: {
      ...base,
      stage: "assessment",
      triage,
      possibleConditions: top.map((condition, index) => ({
        name: condition.name, likelihood: index === 0 ? "medium" : "low", why: `Aapne bataya: ${matches[index].hits.join(", ")}`,
      })),
      tests: uniqueBy(top.flatMap((condition) => condition.tests), (t) => t.name),
      medicines,
      homeRemedies: uniqueBy(top.flatMap((condition) => condition.homeRemedies), (r) => r),
      warningSigns: uniqueBy(top.flatMap((condition) => condition.redFlags), (r) => r),
      specialist: main.specialist,
      learnedFrom,
    },
  };
};
