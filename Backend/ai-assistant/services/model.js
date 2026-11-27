// The assistant's own trained model (no API key, no internet). Two parts:
// 1. A Naive Bayes classifier that guesses diseases from the symptoms a patient writes.
// 2. A question–answer index (TF-IDF) that finds the closest question from your Q&A files.
// Training data comes from services/training.js; this file only does the maths, so it is easy to test.
import { normaliseText, SYMPTOMS } from "./symptoms.js";

// Chat words that say nothing about a disease (English and Hinglish).
const STOP_WORDS = new Set(`
  i me my mine we our you your he she it its they them their a an the and or but if so of to in on at by for with from
  is am are was were be been being have has had do does did can could will would should shall may might must
  this that these those there here what which who whom when where why how all any some also very too just only
  since from till until about after before again more most less much many few
  hai hain hoon hu ho hota hoti hote tha thi the raha rahi rahe rha rhi gaya gayi mujhe mujhko mera meri mere
  hum hame hamein humko aap aapko aapka aapki tum tumhe use usko unko iska uska unka ye yeh wo woh
  se ko ka ki ke ne mein me par pe tak bhi aur ya to toh na nahi nhi kuch koi kya kyu kyun kaise kab kitna kitni kitne
  din dino roz hafte hafta mahine saal kal aaj abhi subah shaam raat bahut zyada thoda thodi sa si
  please plz pls doctor madam ji sahab
`.split(/\s+/).filter(Boolean));

const words = (text) => normaliseText(text).replace(/[./]/g, " ").split(" ").filter(Boolean);

// [[variant, canonical], ...] longest first. Built-in symptom words plus your synonyms.csv.
export const buildSynonyms = (extra = []) => {
  const pairs = [];
  for (const [canonical, variants] of Object.entries(SYMPTOMS)) {
    for (const variant of variants) pairs.push([normaliseText(variant), canonical]);
  }
  for (const { word, means } of extra) {
    const variant = normaliseText(word);
    const canonical = normaliseText(means);
    if (variant && canonical) pairs.push([variant, canonical]);
  }
  return pairs.sort((a, b) => b[0].length - a[0].length);
};

const DEFAULT_SYNONYMS = buildSynonyms();

// Short variants ("gas", "kaf") must be whole words; longer ones may start a word ("sneez" -> "sneezing").
const hasVariant = (spaced, variant) => (variant.length < 5
  ? spaced.includes(` ${variant} `)
  : spaced.includes(` ${variant}`));

// Words of a symptom description, with Hinglish symptoms also written in English
// ("sir dard" -> also "headache"), so training data and patients can use either language.
export const symptomTokens = (text, synonyms = DEFAULT_SYNONYMS) => {
  const base = words(text);
  const spaced = ` ${base.join(" ")} `;
  const extra = synonyms.filter(([variant]) => hasVariant(spaced, variant)).flatMap(([, canonical]) => words(canonical));
  const list = [...base, ...extra].filter((word) => word.length > 1 && !STOP_WORDS.has(word) && !/^\d+$/.test(word));
  const bigrams = list.slice(1).map((word, index) => `${list[index]} ${word}`);
  return [...list, ...bigrams];
};

// A symptom's words as written, and in English: "sir dard" -> [["sir", "dard"], ["headache"]].
// The English form is used only when a synonym means the whole symptom ("high fever" is not just "fever").
const symptomForms = (symptom, synonyms) => {
  const all = words(symptom);
  const own = all.filter((word) => !STOP_WORDS.has(word));
  const whole = all.join(" ");
  const english = synonyms.filter(([variant]) => variant === whole).flatMap(([, canonical]) => words(canonical));
  return [own.length >= Math.min(2, all.length) ? own : [], english];
};

// --- Disease classifier -------------------------------------------------------------

// examples: [{ key, text, weight? }] — one per symptom list (a CSV row, a dataset symptom, a doctor case).
// info: { [key]: { name, symptoms: [names, most common first], precautions, specialist, triage, source } }.
export const trainClassifier = ({ examples, info, synonyms = DEFAULT_SYNONYMS }) => {
  const classes = new Map();
  const vocab = new Set();
  for (const { key, text, weight = 1 } of examples) {
    if (!info[key] || !(weight > 0)) continue;
    if (!classes.has(key)) classes.set(key, { counts: {}, total: 0 });
    const entry = classes.get(key);
    for (const token of symptomTokens(text, synonyms)) {
      entry.counts[token] = (entry.counts[token] || 0) + weight;
      entry.total += weight;
      vocab.add(token);
    }
  }
  return {
    vocabSize: vocab.size,
    classes: [...classes.entries()]
      .filter(([, entry]) => entry.total > 0)
      .map(([key, entry]) => ({ key, ...entry, ...info[key] })),
  };
};

const SMOOTHING = 1;

// Most likely diseases for what the patient wrote. Each result:
// { name, score (0–1 probability), matchedSymptoms, otherSymptoms, precautions, specialist, triage, source, medicines }.
export const predictDiseases = (classifier, text, { limit = 3, synonyms = DEFAULT_SYNONYMS } = {}) => {
  if (!classifier?.classes?.length) return [];
  const tokens = [...new Set(symptomTokens(text, synonyms))];
  const known = tokens.filter((token) => classifier.classes.some((c) => c.counts[token]));
  if (!known.length) return [];
  const tokenSet = new Set(tokens);

  const scored = classifier.classes.map((c) => {
    const denominator = c.total + SMOOTHING * classifier.vocabSize;
    const logP = known.reduce((sum, token) => sum + Math.log(((c.counts[token] || 0) + SMOOTHING) / denominator), 0);
    return { c, logP };
  });
  const best = Math.max(...scored.map((s) => s.logP));
  const sum = scored.reduce((total, s) => total + Math.exp(s.logP - best), 0);

  return scored
    .map(({ c, logP }) => {
      // A symptom matches when all its words appear, in its own words or in English ("sir dard" or "headache").
      const matched = c.symptoms.filter((symptom) => symptomForms(symptom, synonyms)
        .some((parts) => parts.length && parts.every((part) => tokenSet.has(part))));
      return { c, matched, probability: Math.exp(logP - best) / sum };
    })
    // Needs at least two matching symptoms (or all of them, for a disease with one).
    .filter((item) => item.matched.length >= Math.min(2, item.c.symptoms.length) && item.probability >= 0.15)
    .sort((a, b) => b.probability - a.probability)
    .slice(0, limit)
    .map(({ c, matched, probability }) => ({
      name: c.name,
      score: Math.round(probability * 100) / 100,
      matchedSymptoms: matched,
      otherSymptoms: c.symptoms.filter((s) => !matched.includes(s)).slice(0, 6),
      precautions: c.precautions || [],
      specialist: c.specialist || "",
      triage: c.triage || "",
      source: c.source || "",
      medicines: c.medicines || [],
    }));
};

// --- Question & answer index --------------------------------------------------------

const qaTokens = (text) => words(text).filter((word) => !/^\d+$/.test(word));

const termCounts = (tokens) => tokens.reduce((counts, token) => ({ ...counts, [token]: (counts[token] || 0) + 1 }), {});

// entries: [{ questions: [variants], answer, answerEn? }].
export const trainAnswers = (entries) => {
  const items = entries.flatMap((entry, index) => entry.questions.map((question) => ({ index, counts: termCounts(qaTokens(question)) })))
    .filter((item) => Object.keys(item.counts).length);
  const documentFrequency = {};
  for (const item of items) for (const token of Object.keys(item.counts)) documentFrequency[token] = (documentFrequency[token] || 0) + 1;
  const idf = Object.fromEntries(Object.entries(documentFrequency).map(([token, df]) => [token, Math.log((items.length + 1) / (df + 1)) + 1]));
  const maxIdf = Math.log(items.length + 1) + 1;
  const vectors = items.map(({ index, counts }) => {
    const vector = Object.fromEntries(Object.entries(counts).map(([token, count]) => [token, count * idf[token]]));
    const norm = Math.sqrt(Object.values(vector).reduce((sum, w) => sum + w * w, 0));
    return { index, vector, norm };
  });
  return { idf, maxIdf, vectors, answers: entries.map(({ answer, answerEn }) => ({ answer, answerEn: answerEn || "" })) };
};

// The closest known question: { answer, answerEn, similarity (0–1) } or null.
export const findAnswer = (index, text) => {
  if (!index?.vectors?.length) return null;
  const counts = termCounts(qaTokens(text));
  const query = Object.fromEntries(Object.entries(counts).map(([token, count]) => [token, count * (index.idf[token] ?? index.maxIdf)]));
  const queryNorm = Math.sqrt(Object.values(query).reduce((sum, w) => sum + w * w, 0));
  if (!queryNorm) return null;
  let best = null;
  for (const { index: answerIndex, vector, norm } of index.vectors) {
    let dot = 0;
    for (const [token, weight] of Object.entries(vector)) if (query[token]) dot += weight * query[token];
    const similarity = dot / (norm * queryNorm);
    if (!best || similarity > best.similarity) best = { answerIndex, similarity };
  }
  return best && { ...index.answers[best.answerIndex], similarity: Math.round(best.similarity * 100) / 100 };
};
