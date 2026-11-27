// Loads the cleaned, compressed datasets from data/compact/ into MongoDB.
//
//   npm run ai:import-data                    # uses MONGODB_URI from .env
//   npm run ai:import-data -- --uri <uri>     # another database
//
// Each collection is replaced as a whole, so running it again is safe.
// To rebuild data/compact from the raw files first, run: npm run ai:build-data
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import AiComposition from "../models/AiComposition.js";
import AiDisease from "../models/AiDisease.js";
import AiMedicine from "../models/AiMedicine.js";
import { medicineNameKey } from "../services/medicineData.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const COMPACT = path.join(here, "..", "data", "compact");
const BATCH = 2000;

const argument = (name) => {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
};

const readJsonLines = (fileName) => {
  const file = path.join(COMPACT, fileName);
  if (!fs.existsSync(file)) return null;
  return zlib.gunzipSync(fs.readFileSync(file)).toString("utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
};

const replaceCollection = async (Model, records, label) => {
  if (!records) {
    console.log(`Skipping ${label} (file not found).`);
    return;
  }
  await Model.deleteMany({});
  await Model.syncIndexes();
  for (let start = 0; start < records.length; start += BATCH) {
    await Model.insertMany(records.slice(start, start + BATCH), { ordered: false, lean: true });
    process.stdout.write(`\r  ${label}: ${Math.min(start + BATCH, records.length).toLocaleString("en-IN")} / ${records.length.toLocaleString("en-IN")}`);
  }
  console.log(`\r  ${label}: ${records.length.toLocaleString("en-IN")} loaded.            `);
};

const main = async () => {
  const uri = argument("uri") || process.env.MONGODB_URI;
  if (!uri) throw new Error("No database: set MONGODB_URI in .env or pass --uri.");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  console.log(`Connected to ${mongoose.connection.host}/${mongoose.connection.name}`);

  // The first version of the import used one big collection; it is replaced by these three.
  await mongoose.connection.db.dropCollection("aimedicineinfos").catch(() => {});

  const compositions = readJsonLines("compositions.jsonl.gz")?.map(({ id, ...composition }) => ({
    _id: id,
    ...composition,
    saltKeys: composition.salts.map((salt) => salt.name.toLowerCase()),
  }));
  const medicines = readJsonLines("medicines.jsonl.gz")?.map((medicine) => ({ ...medicine, nameKey: medicineNameKey(medicine.name) }));
  const diseases = readJsonLines("diseases.jsonl.gz");

  await replaceCollection(AiComposition, compositions, "salt combinations");
  await replaceCollection(AiMedicine, medicines, "medicines");
  await replaceCollection(AiDisease, diseases, "diseases");
  console.log("Done.");
};

main()
  .catch((error) => {
    console.error("Import failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
