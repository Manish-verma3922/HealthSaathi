// The assistant's reference library (imported datasets, see scripts/importData.js):
// medicine brands and salt combinations, and diseases with their usual symptoms.
import AiComposition from "../models/AiComposition.js";
import AiMedicine from "../models/AiMedicine.js";
import { normaliseText } from "./symptoms.js";
import { SEVERITY_ORDER } from "./medicineData.js";
import { predictFromModel } from "./training.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Words that are never medicine names (Hinglish and English chat words, symptoms, units).
const NOT_MEDICINES = new Set(`
  mujhe mera meri mere hamko humko aapka aapki kya kaise kab kitne kitna kitni kyun nahi nhi haan hai hain tha thi raha rahi rahe
  dard bukhar khansi sardi zukam ulti dast kabz jalan khujli kamzori chakkar pet sir gala kamar ghutne seene badan
  ke liye wala wali lena leni lete liya diya kiya karna karta karte kuch bahut zyada thoda abhi kal aaj din hafte mahine saal
  doctor dawa dawai dawaai goli tablet tablets capsule capsules syrup cream injection drops medicine medicines dose
  what which when where with from have been this that will would should could about after before since days weeks
  fever cough cold pain headache vomiting nausea diarrhea diarrhoea acidity allergy infection rash itching weakness
  baby child bacche bachcha beta beti papa mummy mother father wife husband sister brother
  please help thanks thank also some take taking took using used side effect effects uses price cheap sasta
  morning night evening daily twice thrice once
  blood sugar pressure body head throat stomach skin hand hands legs eyes nose teeth chest back neck heart lungs kidney liver
  high level test report normal problem since there their they very much more less still again
`.split(/\s+/).filter(Boolean));

// Medicines the patient mentioned by brand or salt name ("Dolo 650 le raha hoon", "paracetamol").
export const findMentionedMedicines = async (text, limit = 4) => {
  const words = [...new Set(normaliseText(text).split(" "))]
    .filter((word) => /^[a-z][a-z-]{3,}$/.test(word) && !NOT_MEDICINES.has(word))
    .slice(0, 25);
  if (!words.length) return [];

  const [compositions, brands] = await Promise.all([
    AiComposition.find({ saltKeys: { $in: words } }).limit(10).lean(),
    AiMedicine.find({ nameKey: { $regex: `^(${words.map(escapeRegex).join("|")})\\b` } })
      .select("name nameKey composition price").limit(20).lean(),
  ]);

  const found = new Map();
  // A brand mentioned by name: use the brand whose name best matches the text.
  const value = ` ${normaliseText(text)} `;
  for (const brand of brands.sort((a, b) => b.nameKey.length - a.nameKey.length)) {
    const firstWord = brand.nameKey.split(" ")[0];
    if (found.has(`word:${firstWord}`)) continue;
    // Prefer an exact brand+strength match ("dolo 650") over the first brand with that word.
    const exact = brands.find((b) => b.nameKey.split(" ")[0] === firstWord && value.includes(` ${b.nameKey.split(" ").slice(0, 2).join(" ")} `));
    const chosen = exact || brand;
    found.set(`word:${firstWord}`, { mentioned: chosen.name, compositionId: chosen.composition });
  }
  // A salt mentioned by name: pick its most common single-salt composition.
  for (const composition of compositions) {
    const salt = composition.saltKeys.find((key) => words.includes(key));
    if (!salt || found.has(`word:${salt}`) || composition.saltKeys.length > 1) continue;
    found.set(`word:${salt}`, { mentioned: composition.salts[0].name, compositionId: composition._id });
  }

  const items = [...found.values()].slice(0, limit);
  const ids = [...new Set(items.map((item) => item.compositionId).filter(Boolean))];
  const byId = new Map((await AiComposition.find({ _id: { $in: ids } }).lean()).map((c) => [c._id, c]));
  return Promise.all(items.filter((item) => byId.has(item.compositionId)).map(async (item) => describeComposition(byId.get(item.compositionId), item.mentioned)));
};

const cheapestBrands = async (compositionId, limit = 3) => {
  const brands = await AiMedicine.find({ composition: compositionId, price: { $gt: 0 } })
    .select("name price").sort({ price: 1 }).limit(limit).lean();
  return brands.map((brand) => ({ name: brand.name, price: brand.price }));
};

export const describeComposition = async (composition, mentioned = "") => ({
  name: mentioned || composition.salts.map((s) => s.name).join(" + "),
  composition: composition.salts.map((s) => `${s.name}${s.strength ? ` ${s.strength}` : ""}`).join(" + "),
  category: composition.category,
  uses: composition.uses,
  sideEffects: composition.sideEffects.slice(0, 8),
  seriousInteractions: composition.interactions
    .filter((i) => ["SERIOUS", "LIFE-THREATENING"].includes(i.severity))
    .slice(0, 6)
    .map((i) => `${i.drug} (${i.severity.toLowerCase()})`),
  cheapest: await cheapestBrands(composition._id),
  saltKeys: composition.saltKeys,
  interactions: composition.interactions,
});

// The salt combination for a medicine the assistant suggested ("Paracetamol 500 mg").
export const findCompositionForSuggestion = async (name) => {
  const value = normaliseText(name);
  const strength = value.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|iu|%)/);
  const words = value.split(" ").filter((word) => /^[a-z][a-z-]{3,}$/.test(word));
  if (!words.length) return null;
  // Exact salt + strength first ("paracetamol 500mg").
  if (strength) {
    const exact = await AiComposition.findOne({ key: { $in: words.map((word) => `${word} ${strength[1]}${strength[2]}`) } }).lean();
    if (exact) return exact;
  }
  const candidates = await AiComposition.find({ saltKeys: { $in: words } }).limit(40).lean();
  const single = candidates.filter((c) => c.saltKeys.every((key) => words.some((word) => key.includes(word) || word.includes(key))));
  const pool = single.length ? single : candidates;
  if (!pool.length) return null;
  const wanted = strength ? `${strength[1]}${strength[2]}` : "";
  return pool.find((c) => wanted && c.salts.some((s) => s.strength.toLowerCase() === wanted)) || pool[0];
};

// Interactions between medicines the patient already takes and the ones suggested now,
// checked both ways (either medicine's list may name the other).
// Each medicine: { name, saltKeys, interactions }.
export const findInteractions = (current = [], suggested = []) => {
  const names = (list, other) => (list || []).find((i) => other.saltKeys?.some((salt) => i.drug.toLowerCase().includes(salt) || salt.includes(i.drug.toLowerCase())));
  const warnings = [];
  for (const medicine of suggested) {
    for (const other of current) {
      const hit = names(medicine.interactions, other) || names(other.interactions, medicine);
      if (hit && SEVERITY_ORDER.indexOf(hit.severity) >= 1) {
        warnings.push(`${medicine.name} + ${other.name}: ${hit.severity.toLowerCase()} interaction — ${hit.severity === "MODERATE" ? "use with care and ask a pharmacist" : "do not take together without a doctor"}.`);
      }
    }
  }
  return [...new Set(warnings)].slice(0, 6);
};

// Diseases whose usual symptoms appear in what the patient wrote, ranked by the trained model
// (public dataset + your training files + doctors' patterns; see training.js).
export const matchDiseases = async ({ text, limit = 3 }) => predictFromModel(text, limit);
