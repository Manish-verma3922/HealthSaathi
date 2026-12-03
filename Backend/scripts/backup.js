// Full database backup (every collection, including uploaded files stored in GridFS).
//   npm run backup                 → backups/healthsathi-<date>.hsbk
//   npm run backup -- <file>       → a file of your choice
// Set BACKUP_PASSPHRASE to encrypt the backup (AES-256-GCM). Health data should always be
// encrypted when the file leaves the server. Keep the passphrase somewhere safe: without it
// the backup cannot be restored.
// Restore with: npm run restore -- <file>
import "dotenv/config";
import { createWriteStream, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { PassThrough } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";
import mongoose from "mongoose";
import { encryptionHeader } from "./backupFormat.js";

const { EJSON } = mongoose.mongo.BSON;

const run = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set.");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const target = resolve(process.argv[2] || `backups/healthsathi-${stamp}.hsbk`);
  mkdirSync(dirname(target), { recursive: true });

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  const db = mongoose.connection.db;
  const collections = (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((item) => item.name)
    .filter((name) => !name.startsWith("system."));

  const passphrase = process.env.BACKUP_PASSPHRASE || "";
  const { header, cipher } = encryptionHeader(passphrase);
  const out = createWriteStream(target);
  out.write(header);

  const lines = new PassThrough();
  const counts = {};
  const writing = pipeline(
    lines,
    createGzip({ level: 9 }),
    ...(cipher ? [cipher] : []),
    out,
    { end: false },
  );

  for (const name of collections) {
    counts[name] = 0;
    for await (const document of db.collection(name).find({})) {
      const ok = lines.write(`${JSON.stringify({ c: name, d: EJSON.serialize(document, { relaxed: false }) })}\n`);
      counts[name] += 1;
      if (!ok) await new Promise((done) => lines.once("drain", done));
    }
  }
  lines.end();
  await writing;
  if (cipher) out.write(cipher.getAuthTag());
  await new Promise((done, fail) => out.end((error) => (error ? fail(error) : done())));
  await mongoose.disconnect();

  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  console.log(`Backup written to ${target}`);
  console.log(`${collections.length} collections, ${total} documents${cipher ? ", encrypted" : " (NOT encrypted: set BACKUP_PASSPHRASE)"}.`);
};

run().catch(async (error) => {
  console.error("Backup failed:", error.message);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
