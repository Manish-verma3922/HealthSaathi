import { createHmac, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import OtpCode from "../models/OtpCode.js";
import { validateCredentials } from "../utils/auth.js";
import { checkAdminCode, generateAdminCode, hashAdminCode } from "../utils/adminCode.js";
import { issueSession } from "../utils/sessions.js";
import { OTP_MAX_ATTEMPTS, OTP_TTL_MS, generateOtp } from "../utils/otp.js";
import { renderEmail, sendEmail } from "../utils/email.js";

const ADMIN_FIELDS = "fullName email mobile isActive isOwner createdBy createdAt";
const BAD_LOGIN = "The email, password or admin access code is not valid.";

// ---------- Admin sign-in (email + password + access code) ----------

// After the password and access code, admins also enter a code emailed to them, so a leaked
// password + code alone is not enough. ADMIN_LOGIN_OTP=off turns this step off.
export const isAdminOtpRequired = () => {
  const setting = String(process.env.ADMIN_LOGIN_OTP ?? "").trim().toLowerCase();
  if (["off", "false", "0"].includes(setting)) return false;
  if (["on", "true", "email", "1"].includes(setting)) return true;
  return process.env.NODE_ENV !== "test";
};

const OTP_CHANNEL = "admin_login";
const hashLoginCode = (userId, code) =>
  createHmac("sha256", process.env.JWT_SECRET).update(`${OTP_CHANNEL}:${userId}:${code}`).digest("hex");
const maskEmail = (email) => email.replace(/^(.{2})[^@]*(@.*)$/, "$1***$2");

export const adminLogin = async (req, res, next) => {
  try {
    const { email, password, accessCode } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string" || !password || typeof accessCode !== "string") {
      return res.status(400).json({ message: "Enter your email, password and admin access code." });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase(), role: "admin" })
      .select("+password +tokenVersion +adminCodeHash");
    // Check all three every time so the reply never says which one was wrong.
    const passwordOk = user ? await user.comparePassword(password) : false;
    const codeOk = user ? await checkAdminCode(accessCode, user.adminCodeHash) : false;
    if (!user || !user.isActive || !passwordOk || !codeOk) {
      return res.status(401).json({ message: BAD_LOGIN });
    }
    if (!isAdminOtpRequired()) {
      return res.json({ message: "Login successful.", ...(await issueSession(user, req)), user: user.toJSON() });
    }

    const code = generateOtp();
    const now = new Date();
    await OtpCode.findOneAndUpdate(
      { channel: OTP_CHANNEL, target: String(user._id) },
      {
        $set: { codeHash: hashLoginCode(user._id, code), expiresAt: new Date(now.getTime() + OTP_TTL_MS), attempts: 0, lastSentAt: now, windowStartedAt: now },
        $inc: { sentInWindow: 1 },
      },
      { upsert: true },
    );
    const { html, text } = renderEmail({
      heading: "Your admin sign-in code",
      paragraphs: [
        `Hi ${user.fullName}, use this code to finish signing in to the Health Saathi admin panel:`,
        code,
        "It expires in 10 minutes.",
      ],
      footer: "If this was not you, someone knows your password and access code. Change them immediately.",
    });
    await sendEmail({ to: user.email, subject: `${code} is your Health Saathi admin sign-in code`, html, text });
    const challenge = jwt.sign({ purpose: "admin-login", sub: String(user._id) }, process.env.JWT_SECRET, { expiresIn: "10m" });
    return res.json({
      message: `We emailed a 6-digit code to ${maskEmail(user.email)}.`,
      otpRequired: true,
      challenge,
    });
  } catch (error) {
    return next(error);
  }
};

// Second step: { challenge, code }.
export const verifyAdminLogin = async (req, res, next) => {
  try {
    const { challenge, code } = req.body || {};
    let payload;
    try {
      payload = jwt.verify(String(challenge || ""), process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({ message: "This sign-in has expired. Please start again." });
    }
    if (payload.purpose !== "admin-login" || !/^\d{6}$/.test(String(code || ""))) {
      return res.status(400).json({ message: "Enter the 6-digit code from your email." });
    }
    const saved = await OtpCode.findOne({ channel: OTP_CHANNEL, target: payload.sub });
    if (!saved || saved.expiresAt <= new Date() || saved.attempts >= OTP_MAX_ATTEMPTS) {
      return res.status(401).json({ message: "This code has expired. Please sign in again." });
    }
    const expected = Buffer.from(saved.codeHash);
    const actual = Buffer.from(hashLoginCode(payload.sub, String(code)));
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      saved.attempts += 1;
      await saved.save();
      return res.status(401).json({ message: "The code is not correct." });
    }
    await OtpCode.deleteOne({ _id: saved._id });
    const user = await User.findOne({ _id: payload.sub, role: "admin" }).select("+tokenVersion");
    if (!user?.isActive) return res.status(401).json({ message: BAD_LOGIN });
    return res.json({ message: "Login successful.", ...(await issueSession(user, req)), user: user.toJSON() });
  } catch (error) {
    return next(error);
  }
};

// ---------- Owner-only admin management ----------

export const requireOwner = (req, res, next) => {
  if (!req.user?.isOwner) {
    return res.status(403).json({ message: "Only the owner admin can manage admin accounts." });
  }
  return next();
};

// The owner approves every sensitive change by typing their own access code again.
const ownerApproved = async (req) => {
  const owner = await User.findById(req.user._id).select("+adminCodeHash");
  return checkAdminCode(req.body?.ownerCode, owner?.adminCodeHash);
};

const findOtherAdmin = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.adminId)) {
    res.status(400).json({ message: "Admin identifier is invalid." });
    return null;
  }
  if (String(req.params.adminId) === String(req.user._id)) {
    res.status(400).json({ message: "You cannot change your own owner account here." });
    return null;
  }
  const admin = await User.findOne({ _id: req.params.adminId, role: "admin" }).select("+tokenVersion");
  if (!admin) res.status(404).json({ message: "Admin was not found." });
  return admin;
};

export const listAdmins = async (_req, res, next) => {
  try {
    const admins = await User.find({ role: "admin" })
      .select(ADMIN_FIELDS)
      .populate("createdBy", "fullName email")
      .sort({ isOwner: -1, createdAt: 1 })
      .lean();
    return res.json({ count: admins.length, admins });
  } catch (error) {
    return next(error);
  }
};

export const createAdmin = async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!(await ownerApproved(req))) {
      return res.status(403).json({ message: "Your owner access code is not correct. The admin was not created." });
    }
    // Reuse the sign-up rules; "patient" only satisfies the role check.
    const errors = validateCredentials({ ...body, role: "patient" });
    if (errors.length) return res.status(400).json({ message: "Please check the admin details.", errors });

    const email = body.email.trim().toLowerCase();
    const mobile = body.mobile.trim();
    const existing = await User.findOne({ $or: [{ email }, { mobile }] }).lean();
    if (existing) {
      return res.status(409).json({ message: `An account already uses this ${existing.email === email ? "email" : "mobile number"}.` });
    }

    const accessCode = generateAdminCode();
    const admin = await User.create({
      fullName: body.fullName.trim(),
      email,
      mobile,
      password: body.password,
      role: "admin",
      isVerified: true,
      adminCodeHash: await hashAdminCode(accessCode),
      createdBy: req.user._id,
    });
    return res.status(201).json({
      message: "Admin created. Share the access code with them privately — it is shown only once.",
      admin,
      accessCode,
    });
  } catch (error) {
    return next(error);
  }
};

export const setAdminActive = async (req, res, next) => {
  try {
    if (typeof req.body?.isActive !== "boolean") return res.status(400).json({ message: "isActive must be true or false." });
    if (!(await ownerApproved(req))) return res.status(403).json({ message: "Your owner access code is not correct." });
    const admin = await findOtherAdmin(req, res);
    if (!admin) return undefined;
    admin.isActive = req.body.isActive;
    // Blocking signs the admin out of every device straight away.
    if (!req.body.isActive) admin.tokenVersion = (admin.tokenVersion ?? 0) + 1;
    await admin.save();
    return res.json({ message: req.body.isActive ? "Admin unblocked." : "Admin blocked and signed out.", admin });
  } catch (error) {
    return next(error);
  }
};

export const resetAdminCode = async (req, res, next) => {
  try {
    if (!(await ownerApproved(req))) return res.status(403).json({ message: "Your owner access code is not correct." });
    const admin = await findOtherAdmin(req, res);
    if (!admin) return undefined;
    const accessCode = generateAdminCode();
    admin.adminCodeHash = await hashAdminCode(accessCode);
    admin.tokenVersion = (admin.tokenVersion ?? 0) + 1;
    await admin.save();
    return res.json({ message: "New access code issued. The old code no longer works.", admin, accessCode });
  } catch (error) {
    return next(error);
  }
};
