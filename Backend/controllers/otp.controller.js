import OtpCode from "../models/OtpCode.js";
import User from "../models/User.js";
import { renderEmail, sendEmail } from "../utils/email.js";
import {
  OTP_MAX_ATTEMPTS,
  OTP_MAX_PER_HOUR,
  OTP_RESEND_AFTER_MS,
  OTP_TTL_MS,
  createVerificationProof,
  generateOtp,
  hashOtp,
  isEmailVerificationRequired,
  isValidEmail,
  normaliseEmail,
  otpMatches,
} from "../utils/otp.js";

const HOUR_MS = 60 * 60 * 1000;
const CHANNEL = "email";

const readEmail = (body) => {
  const email = normaliseEmail(body?.email);
  return isValidEmail(email) ? email : null;
};

export const getOtpConfig = (_req, res) =>
  res.json({ emailRequired: isEmailVerificationRequired(), resendAfterSeconds: OTP_RESEND_AFTER_MS / 1000 });

const deliver = async (email, code) => {
  const { html, text } = renderEmail({
    heading: `${code} is your verification code`,
    paragraphs: [
      "Use this code to verify your email address on Health Saathi.",
      "It expires in 10 minutes. Never share it with anyone, including Health Saathi staff.",
    ],
  });
  const sent = await sendEmail({ to: email, subject: `${code} is your Health Saathi verification code`, html, text });
  if (!sent && process.env.NODE_ENV === "production") {
    const error = new Error("We could not send the email. Check the address and try again.");
    error.status = 502;
    throw error;
  }
  // In development the email may be refused (e.g. Resend test mode), so show the code locally.
  if (!sent && process.env.NODE_ENV !== "test") console.log(`\n[email OTP not delivered] OTP for ${email}: ${code}\n`);
};

export const sendOtp = async (req, res, next) => {
  try {
    const email = readEmail(req.body);
    if (!email) return res.status(400).json({ message: "Enter a valid email address." });
    if (await User.exists({ email })) {
      return res.status(409).json({ message: "This email address is already registered. Sign in instead." });
    }

    const now = Date.now();
    const existing = await OtpCode.findOne({ channel: CHANNEL, target: email });
    if (existing && now - existing.lastSentAt.getTime() < OTP_RESEND_AFTER_MS) {
      const wait = Math.ceil((OTP_RESEND_AFTER_MS - (now - existing.lastSentAt.getTime())) / 1000);
      return res.status(429).json({ message: `Please wait ${wait} seconds before asking for a new code.`, retryAfterSeconds: wait });
    }
    const windowOpen = existing && now - existing.windowStartedAt.getTime() < HOUR_MS;
    if (windowOpen && existing.sentInWindow >= OTP_MAX_PER_HOUR) {
      return res.status(429).json({ message: "Too many codes requested. Please try again in an hour." });
    }

    const code = generateOtp();
    await deliver(email, code);
    await OtpCode.findOneAndUpdate(
      { channel: CHANNEL, target: email },
      {
        $set: {
          codeHash: hashOtp(email, code),
          expiresAt: new Date(now + OTP_TTL_MS),
          attempts: 0,
          lastSentAt: new Date(now),
          sentInWindow: windowOpen ? existing.sentInWindow + 1 : 1,
          windowStartedAt: windowOpen ? existing.windowStartedAt : new Date(now),
        },
      },
      { upsert: true },
    );
    return res.json({
      message: "We sent a 6-digit code to your email address.",
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendAfterSeconds: OTP_RESEND_AFTER_MS / 1000,
    });
  } catch (error) {
    return next(error);
  }
};

export const verifyOtp = async (req, res, next) => {
  try {
    const email = readEmail(req.body);
    if (!email) return res.status(400).json({ message: "Enter a valid email address." });
    const code = String(req.body?.code ?? "").trim();
    if (!/^\d{6}$/.test(code)) return res.status(400).json({ message: "Enter the 6-digit code." });

    // Count the attempt first so parallel guesses cannot slip past the limit.
    const record = await OtpCode.findOneAndUpdate(
      { channel: CHANNEL, target: email, attempts: { $lt: OTP_MAX_ATTEMPTS }, expiresAt: { $gt: new Date() } },
      { $inc: { attempts: 1 } },
      { returnDocument: "after" },
    );
    if (!record) {
      return res.status(400).json({ message: "This code has expired or was tried too many times. Request a new code." });
    }
    if (!otpMatches(record.codeHash, email, code)) {
      const left = OTP_MAX_ATTEMPTS - record.attempts;
      return res.status(400).json({
        message: left > 0 ? `That code is not correct. ${left} attempt${left === 1 ? "" : "s"} left.` : "That code is not correct. Request a new code.",
      });
    }
    await OtpCode.deleteOne({ _id: record._id });
    return res.json({ message: "Your email address is verified.", verificationToken: createVerificationProof(email) });
  } catch (error) {
    return next(error);
  }
};
