import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_AFTER_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_PER_HOUR = 5;
const PROOF_TTL = "30m";
// Codes are sent by email only; mobile numbers are not verified.
const CHANNEL = "email";

// Every role must verify its email at sign-up. Only SIGNUP_VERIFICATION=off turns it off;
// an empty or missing value keeps it on, so a blank hosting setting cannot skip the check.
export const isEmailVerificationRequired = () =>
  (process.env.SIGNUP_VERIFICATION || "email").trim().toLowerCase() !== "off";

export const normaliseEmail = (value) => (typeof value === "string" ? value.trim().toLowerCase() : "");

export const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const generateOtp = () => String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");

// Keyed hash so a database leak does not reveal codes.
export const hashOtp = (email, code) =>
  createHmac("sha256", process.env.JWT_SECRET).update(`${CHANNEL}:${email}:${code}`).digest("hex");

export const otpMatches = (expectedHash, email, code) => {
  const actual = Buffer.from(hashOtp(email, String(code)));
  const expected = Buffer.from(expectedHash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

// A short-lived signed proof that `email` was verified, handed to sign-up.
export const createVerificationProof = (email) =>
  jwt.sign({ purpose: "signup-verification", channel: CHANNEL, target: email }, process.env.JWT_SECRET, { expiresIn: PROOF_TTL });

export const isValidVerificationProof = (proof, email) => {
  try {
    const payload = jwt.verify(String(proof || ""), process.env.JWT_SECRET);
    return payload.purpose === "signup-verification" && payload.channel === CHANNEL && payload.target === email;
  } catch {
    return false;
  }
};
