import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_AFTER_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_PER_HOUR = 5;
const PROOF_TTL = "30m";

// Channels that must be verified before sign-up, from SIGNUP_VERIFICATION
// ("email,mobile" by default; set it to "" to turn verification off).
export const requiredChannels = () =>
  (process.env.SIGNUP_VERIFICATION ?? "email,mobile")
    .split(",")
    .map((channel) => channel.trim())
    .filter((channel) => ["email", "mobile"].includes(channel));

export const normaliseTarget = (channel, value) =>
  typeof value !== "string" ? "" : channel === "email" ? value.trim().toLowerCase() : value.trim();

export const isValidTarget = (channel, target) =>
  channel === "email"
    ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)
    : /^\+?[0-9]{8,15}$/.test(target);

export const generateOtp = () => String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");

// Keyed hash so a database leak does not reveal codes.
export const hashOtp = (channel, target, code) =>
  createHmac("sha256", process.env.JWT_SECRET).update(`${channel}:${target}:${code}`).digest("hex");

export const otpMatches = (expectedHash, channel, target, code) => {
  const actual = Buffer.from(hashOtp(channel, target, String(code)));
  const expected = Buffer.from(expectedHash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

// A short-lived signed proof that `target` was verified, handed to sign-up.
export const createVerificationProof = (channel, target) =>
  jwt.sign({ purpose: "signup-verification", channel, target }, process.env.JWT_SECRET, { expiresIn: PROOF_TTL });

export const isValidVerificationProof = (proof, channel, target) => {
  try {
    const payload = jwt.verify(String(proof || ""), process.env.JWT_SECRET);
    return payload.purpose === "signup-verification" && payload.channel === channel && payload.target === target;
  } catch {
    return false;
  }
};
