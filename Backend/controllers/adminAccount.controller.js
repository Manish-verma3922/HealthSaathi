import mongoose from "mongoose";
import User from "../models/User.js";
import { createAccessToken, validateCredentials } from "../utils/auth.js";
import { checkAdminCode, generateAdminCode, hashAdminCode } from "../utils/adminCode.js";

const ADMIN_FIELDS = "fullName email mobile isActive isOwner createdBy createdAt";
const BAD_LOGIN = "The email, password or admin access code is not valid.";

// ---------- Admin sign-in (email + password + access code) ----------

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
    return res.json({ message: "Login successful.", token: createAccessToken(user), user: user.toJSON() });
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
