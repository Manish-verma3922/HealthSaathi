// Cleans the raw datasets in data/raw/ (plus your medicines in data/training/medicines/) and writes small, gzip-compressed files to data/compact/.
//
//   npm run ai:build-data
//
// What cleaning does:
// - Medicines: trims text, drops rows without a name or salts, removes duplicate brands,
//   and stores description / uses / side effects / interactions once per salt combination
//   ("composition") instead of repeating them for every brand. Brand rows keep only name,
//   composition, price, manufacturer, category and review scores.
// - Diseases: collapses ~4,900 repeated rows into one record per disease, with how often each
//   symptom appears and the de-duplicated precautions.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { readCsv } from "../services/csv.js";
import { trainingFiles } from "../services/training.js";
import {
  clean, cleanSymptom, compositionKey, genericDescription, medicineNameKey, parseComposition, parseInteractions,
  parsePrice, SEVERITY_ORDER, usesFromDescription,
} from "../services/medicineData.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(here, "..", "data", "raw");
const COMPACT = path.join(here, "..", "data", "compact");

const writeJsonLines = (fileName, records) => {
  const file = path.join(COMPACT, fileName);
  const text = records.map((record) => JSON.stringify(record)).join("\n");
  fs.writeFileSync(file, zlib.gzipSync(text, { level: 9 }));
  return { file: fileName, records: records.length, kb: Math.round(fs.statSync(file).size / 1024) };
};

// Raw files may be plain .csv or gzipped .csv.gz.
const rawFile = (name) => [path.join(RAW, name), path.join(RAW, `${name}.gz`)].find((file) => fs.existsSync(file)) || null;

const buildMedicines = async () => {
  const compositions = new Map(); // key -> composition record
  const brands = new Map(); // nameKey -> brand record

  const compositionFor = (salts) => {
    const key = compositionKey(salts);
    if (!compositions.has(key)) {
      compositions.set(key, {
        key,
        salts: salts.map(({ name, strength }) => ({ name, strength })),
        uses: "",
        description: "",
        sideEffects: new Map(),
        interactions: new Map(),
        categories: new Map(),
      });
    }
    return compositions.get(key);
  };
  const count = (map, value) => { if (value) map.set(value, (map.get(value) || 0) + 1); };

  const big = rawFile("medicine_data.csv");
  if (big) {
    let rows = 0;
    for await (const row of readCsv(big)) {
      rows += 1;
      const name = clean(row.product_name);
      const salts = parseComposition(row.salt_composition);
      if (!name || !salts.length) continue;
      const composition = compositionFor(salts);
      const description = clean(row.medicine_desc);
      if (!composition.description && description) composition.description = genericDescription(description, name);
      if (!composition.uses) composition.uses = usesFromDescription(description);
      clean(row.side_effects).split(",").map(clean).forEach((effect) => count(composition.sideEffects, effect));
      for (const item of parseInteractions(row.drug_interactions)) {
        const id = item.drug.toLowerCase();
        const previous = composition.interactions.get(id);
        if (!previous || SEVERITY_ORDER.indexOf(item.severity) > SEVERITY_ORDER.indexOf(previous.severity)) {
          composition.interactions.set(id, item);
        }
      }
      count(composition.categories, clean(row.sub_category));
      const nameKey = medicineNameKey(name);
      const price = parsePrice(row.product_price);
      const existing = brands.get(nameKey);
      if (!existing || (!existing.price && price)) {
        brands.set(nameKey, { name, composition: composition.key, price, manufacturer: clean(row.product_manufactured) });
      }
      if (rows % 20000 === 0) process.stdout.write(`\r  medicine_data.csv: ${rows.toLocaleString("en-IN")} rows`);
    }
    console.log(`\r  medicine_data.csv: ${rows.toLocaleString("en-IN")} rows read.`);
  }

  const details = rawFile("Medicine_Details.csv");
  if (details) {
    let rows = 0;
    for await (const row of readCsv(details)) {
      rows += 1;
      const name = clean(row["Medicine Name"]);
      const salts = parseComposition(row.Composition);
      if (!name || !salts.length) continue;
      const composition = compositionFor(salts);
      // This file's "Uses" are short and clean; prefer them.
      const uses = clean(row.Uses);
      if (uses && (!composition.uses || composition.uses.length > uses.length * 2)) composition.uses = uses;
      const nameKey = medicineNameKey(name);
      const percent = (value) => (value === "" || !Number.isFinite(Number(value)) ? undefined : Number(value));
      const reviews = [percent(row["Excellent Review %"]), percent(row["Average Review %"]), percent(row["Poor Review %"])];
      const brand = brands.get(nameKey) || { name, composition: composition.key, manufacturer: clean(row.Manufacturer) };
      if (reviews.every((value) => value !== undefined)) brand.reviews = reviews;
      brands.set(nameKey, brand);
    }
    console.log(`  Medicine_Details.csv: ${rows.toLocaleString("en-IN")} rows read.`);
  }

  // Your own medicines (data/training/medicines/*.csv) are added on top and win over the datasets.
  const yours = trainingFiles("medicines");
  if (!big && !details) {
    if (yours.length) console.warn("  Skipping data/training/medicines: the raw datasets in data/raw/ are needed to rebuild the medicine library.");
    return [];
  }
  for (const file of yours) {
    let rows = 0;
    for await (const raw of readCsv(file)) {
      const row = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key.trim().toLowerCase().replace(/\s+/g, "_"), clean(value)]));
      const name = row.name || row.medicine_name;
      const salts = parseComposition(row.composition);
      if (!name || !salts.length) {
        console.warn(`  ${path.basename(file)} line ${rows + 2}: needs "name" and "composition" — skipped.`);
        rows += 1;
        continue;
      }
      rows += 1;
      const composition = compositionFor(salts);
      if (row.uses) composition.uses = row.uses;
      row.side_effects?.split(/[,;|]/).map(clean).filter(Boolean).forEach((effect) => composition.sideEffects.set(effect, 1e6));
      if (row.category) composition.categories.set(row.category, 1e6);
      const nameKey = medicineNameKey(name);
      const previous = brands.get(nameKey) || {};
      brands.set(nameKey, {
        ...previous, name, composition: composition.key,
        price: parsePrice(row.price) ?? previous.price, manufacturer: row.manufacturer || previous.manufacturer || "",
      });
    }
    console.log(`  ${path.basename(file)}: ${rows} rows read.`);
  }

  if (!compositions.size) return [];

  // Compositions get short numeric ids so brand rows stay small.
  const compositionList = [...compositions.values()].map((composition, index) => ({
    id: index + 1,
    key: composition.key,
    salts: composition.salts,
    category: [...composition.categories.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "",
    uses: composition.uses,
    description: composition.description,
    sideEffects: [...composition.sideEffects.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([effect]) => effect),
    interactions: [...composition.interactions.values()]
      .sort((a, b) => SEVERITY_ORDER.indexOf(b.severity) - SEVERITY_ORDER.indexOf(a.severity))
      .slice(0, 25),
  }));
  const idByKey = new Map(compositionList.map((composition) => [composition.key, composition.id]));
  const brandList = [...brands.values()]
    .map((brand) => ({ ...brand, composition: idByKey.get(brand.composition) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return [
    writeJsonLines("compositions.jsonl.gz", compositionList),
    writeJsonLines("medicines.jsonl.gz", brandList),
  ];
};

const buildDiseases = async () => {
  const file = rawFile("disease_symptoms_precautions.csv");
  if (!file) return [];
  const diseases = new Map();
  for await (const row of readCsv(file)) {
    const name = clean(row.disease);
    if (!name) continue;
    if (!diseases.has(name)) diseases.set(name, { name, rows: 0, symptoms: new Map(), precautions: new Set() });
    const disease = diseases.get(name);
    disease.rows += 1;
    for (const symptom of String(row.symptoms).split(",").map(cleanSymptom).filter(Boolean)) {
      disease.symptoms.set(symptom, (disease.symptoms.get(symptom) || 0) + 1);
    }
    String(row.precautions).split(",").map(clean).filter(Boolean)
      .forEach((precaution) => disease.precautions.add(precaution[0].toUpperCase() + precaution.slice(1)));
  }
  const list = [...diseases.values()].map((disease) => ({
    name: disease.name,
    // Share of the dataset's examples of this disease that list the symptom (0–1).
    symptoms: [...disease.symptoms.entries()]
      .map(([symptom, times]) => ({ name: symptom, share: Math.round((times / disease.rows) * 100) / 100 }))
      .sort((a, b) => b.share - a.share),
    precautions: [...disease.precautions],
    source: "huggingface.co/datasets/shanover/disease_symptoms_prec_full (MIT)",
  }));
  return [writeJsonLines("diseases.jsonl.gz", list)];
};

const main = async () => {
  if (!fs.existsSync(RAW)) throw new Error(`No raw data folder: ${RAW}`);
  fs.mkdirSync(COMPACT, { recursive: true });
  console.log("Cleaning datasets…");
  const outputs = [...await buildMedicines(), ...await buildDiseases()];
  for (const output of outputs) console.log(`  wrote ${output.file}: ${output.records.toLocaleString("en-IN")} records, ${output.kb.toLocaleString("en-IN")} KB`);
  console.log("Done. Load them into the database with: npm run ai:import-data");
};

main().catch((error) => {
  console.error("Build failed:", error.message);
  process.exitCode = 1;
});
