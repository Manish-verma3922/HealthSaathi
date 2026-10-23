import OtpCode from "../models/OtpCode.js";
import User from "../models/User.js";
import { renderEmail, sendEmail } from "../utils/email.js";
import {
  OTP_MAX_ATTEMPTS,
  OTP_MAX_PER_HOUR,
  OTP_RESEND_AFTER_MS,
  OTP_TTL_MS,
  createVerificationProof,
  mobileProvider,
  toE164,
  generateOtp,
  hashOtp,
  isValidTarget,
  normaliseTarget,
  otpMatches,
  requiredChannels,
} from "../utils/otp.js";
import { isSmsEnabled, sendOtpSms } from "../utils/sms.js";
import { isFirebaseConfigured, verifyFirebaseIdToken } from "../utils/firebaseAuth.js";

const HOUR_MS = 60 * 60 * 1000;
const labels = { email: "email address", mobile: "mobile number" };

const readRequest = (body) => {
  const channel = body?.channel;
  if (!["email", "mobile"].includes(channel)) return { error: "channel must be email or mobile." };
  const target = normaliseTarget(channel, body.target);
  if (!isValidTarget(channel, target)) return { error: `Enter a valid ${labels[channel]}.` };
  return { channel, target };
};

export const getOtpConfig = (_req, res) =>
  res.json({
    required: requiredChannels(),
    mobileProvider: mobileProvider(),
    smsEnabled: mobileProvider() === "firebase" ? isFirebaseConfigured() : isSmsEnabled(),
    resendAfterSeconds: OTP_RESEND_AFTER_MS / 1000,
  });

const deliver = async (channel, target, code) => {
  if (channel === "mobile") return sendOtpSms(target, code);
  const { html, text } = renderEmail({
    heading: `${code} is your verification code`,
    paragraphs: [
      "Use this code to verify your email address on Health Saathi.",
      "It expires in 10 minutes. Never share it with anyone, including Health Saathi staff.",
    ],
  });
  const sent = await sendEmail({ to: target, subject: `${code} is your Health Saathi verification code`, html, text });
  if (!sent && process.env.NODE_ENV === "production") {
    const error = new Error("We could not send the email. Check the address and try again.");
    error.status = 502;
    throw error;
  }
  // In development the email may be refused (e.g. Resend test mode), so show the code locally.
  if (!sent && process.env.NODE_ENV !== "test") console.log(`\n[email OTP not delivered] OTP for ${target}: ${code}\n`);
  return true;
};

export const sendOtp = async (req, res, next) => {
  try {
    const { channel, target, error } = readRequest(req.body);
    if (error) return res.status(400).json({ message: error });
    if (channel === "mobile" && mobileProvider() === "firebase") {
      return res.status(400).json({ message: "Mobile numbers are verified through Firebase on this site." });
    }
    if (await User.exists({ [channel]: target })) {
      return res.status(409).json({ message: `This ${labels[channel]} is already registered. Sign in instead.` });
    }

    const now = Date.now();
    const existing = await OtpCode.findOne({ channel, target });
    if (existing && now - existing.lastSentAt.getTime() < OTP_RESEND_AFTER_MS) {
      const wait = Math.ceil((OTP_RESEND_AFTER_MS - (now - existing.lastSentAt.getTime())) / 1000);
      return res.status(429).json({ message: `Please wait ${wait} seconds before asking for a new code.`, retryAfterSeconds: wait });
    }
    const windowOpen = existing && now - existing.windowStartedAt.getTime() < HOUR_MS;
    if (windowOpen && existing.sentInWindow >= OTP_MAX_PER_HOUR) {
      return res.status(429).json({ message: "Too many codes requested. Please try again in an hour." });
    }

    const code = generateOtp();
    await deliver(channel, target, code);
    await OtpCode.findOneAndUpdate(
      { channel, target },
      {
        $set: {
          codeHash: hashOtp(channel, target, code),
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
      message: `We sent a 6-digit code to your ${labels[channel]}.`,
      expiresInSeconds: OTP_TTL_MS / 1000,
      resendAfterSeconds: OTP_RESEND_AFTER_MS / 1000,
    });
  } catch (error) {
    return next(error);
  }
};

export const verifyOtp = async (req, res, next) => {
  try {
    const { channel, target, error } = readRequest(req.body);
    if (error) return res.status(400).json({ message: error });
    const code = String(req.body?.code ?? "").trim();
    if (!/^\d{6}$/.test(code)) return res.status(400).json({ message: "Enter the 6-digit code." });

    // Count the attempt first so parallel guesses cannot slip past the limit.
    const record = await OtpCode.findOneAndUpdate(
      { channel, target, attempts: { $lt: OTP_MAX_ATTEMPTS }, expiresAt: { $gt: new Date() } },
      { $inc: { attempts: 1 } },
      { returnDocument: "after" },
    );
    if (!record) {
      return res.status(400).json({ message: "This code has expired or was tried too many times. Request a new code." });
    }
    if (!otpMatches(record.codeHash, channel, target, code)) {
      const left = OTP_MAX_ATTEMPTS - record.attempts;
      return res.status(400).json({
        message: left > 0 ? `That code is not correct. ${left} attempt${left === 1 ? "" : "s"} left.` : "That code is not correct. Request a new code.",
      });
    }
    await OtpCode.deleteOne({ _id: record._id });
    return res.json({ message: `Your ${labels[channel]} is verified.`, verificationToken: createVerificationProof(channel, target) });
  } catch (error) {
    return next(error);
  }
};

// Firebase Phone Auth: the browser sends the SMS and confirms the code with Firebase,
// then hands us the resulting ID token. We check it belongs to our project and to
// this exact number before issuing the same sign-up proof as the other channels.
export const verifyFirebasePhone = async (req, res, next) => {
  try {
    if (mobileProvider() !== "firebase" || !isFirebaseConfigured()) {
      return res.status(400).json({ message: "Firebase phone verification is not enabled." });
    }
    const target = normaliseTarget("mobile", req.body?.target);
    if (!isValidTarget("mobile", target)) return res.status(400).json({ message: `Enter a valid ${labels.mobile}.` });
    if (await User.exists({ mobile: target })) {
      return res.status(409).json({ message: `This ${labels.mobile} is already registered. Sign in instead.` });
    }
    let claims;
    try {
      claims = await verifyFirebaseIdToken(req.body?.idToken);
    } catch (error) {
      console.error("Firebase token rejected:", error.message);
      return res.status(400).json({ message: "Phone verification could not be confirmed. Please try again." });
    }
    if (claims.phone_number !== toE164(target)) {
      return res.status(400).json({ message: "The verified phone number does not match the number you entered." });
    }
    return res.json({ message: `Your ${labels.mobile} is verified.`, verificationToken: createVerificationProof("mobile", target) });
  } catch (error) {
    return next(error);
  }
};
