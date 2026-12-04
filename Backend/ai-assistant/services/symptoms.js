import { CONDITIONS } from "./knowledgeBase.js";

export const normaliseText = (text) => String(text || "")
  .toLowerCase()
  // \p{M} keeps Devanagari vowel signs, so "बुखार" stays one word instead of "ब ख र".
  .replace(/[^\p{L}\p{M}\p{N}\s/.]/gu, " ")
  .replace(/\s+/g, " ")
  .trim();

// Short, comparable key for a diagnosis or condition name ("Viral Fever!" -> "viral fever").
export const conditionKey = (text) => normaliseText(text).replace(/[./]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

const HINGLISH_WORDS = /\b(hai|hain|hoon|hu|mujhe|mera|meri|mere|nahi|nhi|kya|kaise|kis|kaam|aati|aata|dard|bukhar|ho|raha|rahi|se|ko|kab|din|kal|aur|bhi|kuch|mein|ka|ki|ke|ye|yeh|wo|kitna|kitni|leta|leti|lena|chahiye|batao|bataiye)\b/g;

// "hi" for Devanagari, "hinglish" for Roman Hindi, otherwise "en".
export const detectLanguage = (text) => {
  const value = String(text || "");
  if (/[ऀ-ॿ]/.test(value)) return "hi";
  const matches = value.toLowerCase().match(HINGLISH_WORDS) || [];
  return matches.length >= 2 ? "hinglish" : "en";
};

// How long the problem has lasted, in days, if the patient said so.
export const detectDurationDays = (text) => {
  const value = normaliseText(text);
  const match = value.match(/(\d{1,3})\s*(din|day|days|dino|hafte|hafta|week|weeks|mahin[ea]|month|months|saal|year)/);
  if (match) {
    const amount = Number(match[1]);
    const unit = match[2];
    if (/hafte|hafta|week/.test(unit)) return amount * 7;
    if (/mahin|month/.test(unit)) return amount * 30;
    if (/saal|year/.test(unit)) return amount * 365;
    return amount;
  }
  if (/\b(aaj se|today|since morning|subah se|abhi se)\b/.test(value)) return 0;
  if (/\b(kal se|since yesterday|yesterday)\b/.test(value)) return 1;
  if (/\b(parso se|2 days)\b/.test(value)) return 2;
  return null;
};

export const detectAge = (text) => {
  const match = normaliseText(text).match(/(\d{1,3})\s*(saal|sal|years?|yrs?|yr|year old|varsh)\b/);
  const age = match ? Number(match[1]) : null;
  return age && age < 120 ? age : null;
};

export const detectPregnancy = (text) => /pregnan|garbhvat|garbhwati|expecting a baby|\d+\s*(month|mahine)\s*pregnant/.test(normaliseText(text));

export const detectChild = (text) => /\b(baby|bacch[aei]|beta|beti|child|kid|son|daughter|infant|toddler)\b/.test(normaliseText(text));

// Condition matches ranked by how many keywords appear in the text.
export const matchConditions = (text) => {
  const value = ` ${normaliseText(text)} `;
  return CONDITIONS
    .map((condition) => {
      const hits = condition.keywords.filter((keyword) => value.includes(keyword));
      return { condition, score: hits.length, hits };
    })
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score);
};

// One English name per symptom, with the English and Hinglish ways patients say it.
export const SYMPTOMS = {
  fever: ["fever", "bukhar", "bukhaar", "temperature", "taap"],
  chills: ["chills", "kapkapi", "thand lag"],
  "body ache": ["body ache", "body pain", "badan dard", "badan toot"],
  headache: ["headache", "sir dard", "sar dard", "sardard", "sir mein dard", "sir me dard", "migraine"],
  cough: ["cough", "khansi", "khaansi"],
  phlegm: ["phlegm", "balgam", "mucus", "kaf"],
  "sore throat": ["sore throat", "throat pain", "gala dard", "gale mein dard", "gale me dard", "kharash"],
  "runny nose": ["runny nose", "naak beh", "zukam", "zukaam", "jukam", "sardi"],
  sneezing: ["sneez", "chheenk"],
  "breathlessness": ["breathless", "saans phool", "saans fool"],
  "chest pain": ["chest pain", "seene mein dard", "seene me dard"],
  acidity: ["acidity", "heartburn", "jalan", "khatti dakar", "acid"],
  bloating: ["bloating", "gas", "pet phool"],
  "stomach pain": ["stomach pain", "pet dard", "pet mein dard", "pet me dard", "abdominal pain", "marod"],
  vomiting: ["vomit", "ulti"],
  nausea: ["nausea", "ji machal", "jee machal", "matli"],
  diarrhoea: ["diarrh", "loose motion", "dast", "patli potty"],
  constipation: ["constipation", "kabz", "kabj"],
  "burning urination": ["burning urine", "peshab mein jalan", "peshab me jalan", "urine burning"],
  "frequent urination": ["frequent urination", "baar baar peshab"],
  "back pain": ["back pain", "kamar dard"],
  "joint pain": ["joint pain", "jodon", "ghutne", "knee pain"],
  "neck pain": ["neck pain", "gardan dard"],
  itching: ["itching", "khujli", "khaj"],
  rash: ["rash", "daane", "hives", "pitti"],
  weakness: ["weakness", "kamzori", "kamjori", "fatigue", "thakan", "tired"],
  dizziness: ["dizzy", "dizziness", "chakkar"],
  toothache: ["toothache", "tooth pain", "daant dard", "dant dard"],
  "excess thirst": ["excess thirst", "zyada pyas"],
  "period pain": ["period pain", "menstrual", "cramps", "period dard"],
  insomnia: ["insomnia", "neend nahi", "sleepless"],
  anxiety: ["anxiety", "ghabrahat", "tension", "stress"],
};

// How patients say the built-in symptoms, used when the assistant asks about them.
const SYMPTOM_HINGLISH = {
  fever: "bukhar", chills: "kapkapi", "body ache": "badan dard", headache: "sir dard", cough: "khansi", phlegm: "balgam",
  "sore throat": "gale mein dard", "runny nose": "naak behna", sneezing: "chheenk aana", breathlessness: "saans phoolna",
  "chest pain": "seene mein dard", acidity: "seene mein jalan", bloating: "pet phoolna", "stomach pain": "pet dard",
  vomiting: "ulti", nausea: "ji machlana", diarrhoea: "dast", constipation: "kabz", "burning urination": "peshab mein jalan",
  "frequent urination": "baar baar peshab", "back pain": "kamar dard", "joint pain": "jodon mein dard", "neck pain": "gardan dard",
  itching: "khujli", rash: "daane", weakness: "kamzori", dizziness: "chakkar", toothache: "daant dard",
  "excess thirst": "bahut pyaas", "period pain": "periods mein dard", insomnia: "neend na aana", anxiety: "ghabrahat",
};

// Returns a function giving a symptom's name in patients' words: the built-in names above, then your
// synonyms ({ word, means } — the first word listed for a symptom wins). Unknown names come back as they are.
export const symptomLabeller = (synonyms = []) => {
  const fromSynonyms = new Map();
  for (const { word, means } of synonyms) {
    const key = normaliseText(means).replace(/_/g, " ").trim();
    if (key && word && !fromSynonyms.has(key)) fromSynonyms.set(key, word.trim());
  }
  return (name) => {
    const key = normaliseText(name).replace(/_/g, " ").trim();
    return SYMPTOM_HINGLISH[key] || fromSynonyms.get(key) || name;
  };
};

// Plain symptom names found in the text, used for learning and for finding learned patterns.
export const extractSymptoms = (text) => {
  const value = ` ${normaliseText(text)} `;
  return Object.entries(SYMPTOMS)
    .filter(([, words]) => words.some((word) => value.includes(word)))
    .map(([name]) => name);
};
