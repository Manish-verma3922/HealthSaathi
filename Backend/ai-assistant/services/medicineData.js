// Cleaning helpers for the raw datasets (see scripts/buildData.js).

export const clean = (value) => String(value ?? "")
  .replace(/[ ​]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

export const medicineNameKey = (name) => clean(name).toLowerCase().replace(/[^a-z0-9%./+ ]/g, "").slice(0, 200);

// "Amoxycillin  (500mg) +  Clavulanic Acid (125mg)" ->
// [{ name: "Amoxycillin", key: "amoxycillin", strength: "500mg" }, ...]
export const parseComposition = (composition) => clean(composition)
  .split(/\s\+\s|\+(?![^(]*\))/)
  .map((part) => {
    const match = part.trim().match(/^(.*?)\s*\(([^)]*)\)\s*$/);
    const name = clean(match ? match[1] : part);
    return { name, key: name.toLowerCase(), strength: clean(match?.[2]).replace(/\s+/g, "") };
  })
  .filter((salt) => salt.name);

// Same value for every brand with the same salts and strengths.
export const compositionKey = (salts) => salts
  .map((salt) => `${salt.key} ${salt.strength.toLowerCase()}`.trim())
  .sort()
  .join(" + ");

export const parsePrice = (value) => {
  const number = Number(String(value ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(number) && number > 0 ? Math.round(number * 100) / 100 : undefined;
};

export const SEVERITY_ORDER = ["MINOR", "MODERATE", "SERIOUS", "LIFE-THREATENING"];

// '{"drug": ["Benazepril"], "brand": [" Apriace"], "effect": ["MODERATE"]}' -> [{ drug, brands, severity }]
export const parseInteractions = (value) => {
  try {
    const data = JSON.parse(value);
    return (data.drug || []).map((drug, index) => ({
      drug: clean(drug),
      brands: clean(data.brand?.[index]),
      severity: clean(data.effect?.[index]).toUpperCase(),
    })).filter((item) => item.drug);
  } catch {
    return [];
  }
};

// The "used to treat …" part of a long description.
export const usesFromDescription = (description) => {
  const match = clean(description).match(/\b(?:is|are)\s+(?:a\s+[\w\s-]*?medicine\s+)?used\s+(?:to|in|for)\s+([^.]{5,300})\./i);
  return match ? clean(match[1]) : "";
};

// Makes a brand's description describe the medicine in general ("Dolo 650 Tablet is…" -> "This medicine is…"),
// and cuts it at a sentence end near maxLength.
export const genericDescription = (description, brandName, maxLength = 600) => {
  let text = clean(description);
  if (brandName) text = text.split(clean(brandName)).join("This medicine");
  text = text
    .replace(/\.(?=[A-Z])/g, ". ")
    .replace(/This medicine is an? ([\w\s-]{0,40}?)medicine (used|that)/g, (_, kind, verb) => `This ${kind.trim() ? `${kind.trim()} ` : ""}medicine is ${verb === "used" ? "used" : "one that"}`);
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const end = cut.lastIndexOf(". ");
  return end > maxLength / 2 ? cut.slice(0, end + 1) : `${cut.trim()}…`;
};

// Symptom names in the disease dataset look like "dischromic__patches" or " skin_rash".
export const cleanSymptom = (value) => clean(String(value).replace(/_+/g, " ")).toLowerCase();
