// Shared by backup.js and restore.js.
// File layout: "HSBK1" + flag byte (1 = encrypted) [+ 16-byte salt + 12-byte IV] + body [+ 16-byte GCM tag].
// The body is gzip'd lines of {"c": collection, "d": <document as Extended JSON>}.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

export const MAGIC = Buffer.from("HSBK1");
export const SALT_BYTES = 16;
export const IV_BYTES = 12;
export const TAG_BYTES = 16;

const keyFrom = (passphrase, salt) => scryptSync(passphrase, salt, 32);

export const encryptionHeader = (passphrase) => {
  if (!passphrase) return { header: Buffer.concat([MAGIC, Buffer.from([0])]), cipher: null };
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(passphrase, salt), iv);
  return { header: Buffer.concat([MAGIC, Buffer.from([1]), salt, iv]), cipher };
};

export const decipherFor = (headerBytes, passphrase, tag) => {
  const salt = headerBytes.subarray(MAGIC.length + 1, MAGIC.length + 1 + SALT_BYTES);
  const iv = headerBytes.subarray(MAGIC.length + 1 + SALT_BYTES, MAGIC.length + 1 + SALT_BYTES + IV_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", keyFrom(passphrase, salt), iv);
  decipher.setAuthTag(tag);
  return decipher;
};
