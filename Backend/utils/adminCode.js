import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";

// No 0/O/1/I/L so the code is easy to read out and type.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

// A fresh admin access code such as "HSA-7KQ2-M9XD-4RTP". It is shown once and only its hash is kept.
export const generateAdminCode = () => {
  const group = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `HSA-${group()}-${group()}-${group()}`;
};

// Accepts the code with any case, spaces or missing dashes.
export const normaliseAdminCode = (code) => {
  if (typeof code !== "string") return "";
  const compact = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^HSA[A-Z0-9]{12}$/.test(compact)) return "";
  return `HSA-${compact.slice(3, 7)}-${compact.slice(7, 11)}-${compact.slice(11, 15)}`;
};

export const hashAdminCode = (code) => bcrypt.hash(normaliseAdminCode(code), 12);

export const checkAdminCode = async (code, hash) => {
  const normalised = normaliseAdminCode(code);
  if (!normalised || !hash) return false;
  return bcrypt.compare(normalised, hash);
};
