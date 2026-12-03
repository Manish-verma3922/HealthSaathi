// Restores a backup made by scripts/backup.js.
//   npm run restore -- <file>            → into the database in MONGODB_URI
//   npm run restore -- <file> --replace  → empty each collection first (otherwise existing ids are skipped)
// Encrypted backups need the same BACKUP_PASSPHRASE that created them.
// Tip: restore into a spare database first (change MONGODB_URI) to check the backup works.
import "dotenv/config";
import { createReadStream, openSync, readSync, closeSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";
import mongoose from "mongoose";
import { IV_BYTES, MAGIC, SALT_BYTES, TAG_BYTES, decipherFor } from "./backupFormat.js";

const { EJSON } = mongoose.mongo.BSON;
const BATCH = 500;

const readBytes = (file, position, length) => {
  const fd = openSync(file, "r");
  try {
    const buffer = Buffer.alloc(length);
    readSync(fd, buffer, 0, length, position);
    return buffer;
  } finally {
    closeSync(fd);
  }
};

const run = async () => {
  const file = process.argv[2] && resolve(process.argv[2]);
  const replace = process.argv.includes("--replace");
  if (!file) throw new Error("Usage: npm run restore -- <backup file> [--replace]");
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set.");

  const size = statSync(file).size;
  const start = readBytes(file, 0, MAGIC.length + 1 + SALT_BYTES + IV_BYTES);
  if (!start.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("This is not a Health Saathi backup file.");
  const encrypted = start[MAGIC.length] === 1;

  const BAD_FILE = "Wrong BACKUP_PASSPHRASE, or the backup file is damaged.";
  const openBody = () => {
    if (!encrypted) return createReadStream(file, { start: MAGIC.length + 1 });
    const passphrase = process.env.BACKUP_PASSPHRASE;
    if (!passphrase) throw new Error("This backup is encrypted. Set BACKUP_PASSPHRASE.");
    const bodyStart = MAGIC.length + 1 + SALT_BYTES + IV_BYTES;
    const tag = readBytes(file, size - TAG_BYTES, TAG_BYTES);
    return createReadStream(file, { start: bodyStart, end: size - TAG_BYTES - 1 }).pipe(decipherFor(start, passphrase, tag));
  };
  // Lines of the backup; any decryption or unzip problem becomes one clear error.
  const readLines = () => {
    const body = openBody();
    const gunzip = createGunzip();
    body.on("error", () => gunzip.destroy(new Error(BAD_FILE)));
    return createInterface({ input: body.pipe(gunzip), crlfDelay: Infinity });
  };

  // Check the whole file first, so a wrong passphrase or damaged file changes nothing.
  try {
    for await (const _line of readLines()) { /* reading is the check */ }
  } catch {
    throw new Error(BAD_FILE);
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  const db = mongoose.connection.db;
  const cleared = new Set();
  const batches = new Map();
  const counts = {};

  const flush = async (name) => {
    const docs = batches.get(name);
    if (!docs?.length) return;
    batches.set(name, []);
    try {
      await db.collection(name).insertMany(docs, { ordered: false });
    } catch (error) {
      // Duplicate ids (already in the database) are skipped; anything else stops the restore.
      if (error.code !== 11000 && !error.writeErrors?.every((item) => item.code === 11000)) throw error;
    }
  };

  for await (const line of readLines()) {
    if (!line) continue;
    const { c: name, d } = JSON.parse(line);
    if (replace && !cleared.has(name)) {
      await db.collection(name).deleteMany({});
      cleared.add(name);
    }
    if (!batches.has(name)) batches.set(name, []);
    batches.get(name).push(EJSON.deserialize(d, { relaxed: false }));
    counts[name] = (counts[name] ?? 0) + 1;
    if (batches.get(name).length >= BATCH) await flush(name);
  }
  for (const name of batches.keys()) await flush(name);
  await mongoose.disconnect();
  console.log(`Restored ${Object.values(counts).reduce((sum, count) => sum + count, 0)} documents into ${Object.keys(counts).length} collections.`);
  console.log("Indexes are rebuilt automatically when the API starts.");
};

run().catch(async (error) => {
  console.error("Restore failed:", error.message);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
