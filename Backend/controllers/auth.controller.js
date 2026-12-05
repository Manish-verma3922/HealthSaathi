import User from "../models/User.js";
import PatientProfile from "../models/PatientProfile.js";
import DoctorProfile from "../models/DoctorProfile.js";
import MedicalStoreProfile from "../models/MedicalStoreProfile.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import AmbulanceProviderProfile from "../models/AmbulanceProviderProfile.js";
import HomeCareProviderProfile from "../models/HomeCareProviderProfile.js";
import { LEGAL_VERSION, validateCredentials } from "../utils/auth.js";
import { validateProfileImage } from "../utils/image.js";
import { createHash, randomBytes } from "node:crypto";
import { clientUrl, renderEmail, sendEmail } from "../utils/email.js";
import { isEmailVerificationRequired, isValidVerificationProof, normaliseEmail } from "../utils/otp.js";
import { SessionError, issueSession, revokeAllSessions, revokeSession, rotateSession } from "../utils/sessions.js";
import { deleteAccountData, deletionBlockers } from "../utils/accountDeletion.js";
import { ensureReferralCode, findReferrer } from "../utils/wallet.js";
import { inBackground, notifyAdminsNewPartner } from "../utils/notify.js";

const RESET_WINDOW_MS = 30 * 60 * 1000;
const hashToken = (token) => createHash("sha256").update(token).digest("hex");

const profileModels = {
  patient: PatientProfile,
  doctor: DoctorProfile,
  medical_store: MedicalStoreProfile,
  delivery_boy: DeliveryBoyProfile,
  lab_partner: LabPartnerProfile,
  ambulance_provider: AmbulanceProviderProfile,
  home_care_provider: HomeCareProviderProfile,
};

// Profile fields a user may change after registration. Listing, verification
// and demo flags are deliberately excluded so accounts cannot self-approve.
const editableProfileFields = {
  patient: ["dateOfBirth", "gender", "address", "city", "state", "pincode"],
  doctor: ["specialization", "qualification", "experience", "clinicName", "clinicAddress", "consultationFee", "about", "languages"],
  medical_store: ["storeName", "gstNumber", "storeAddress", "city", "state", "pincode"],
  delivery_boy: ["dateOfBirth", "gender", "address", "city", "state", "pincode", "vehicleType", "vehicleNumber"],
  lab_partner: ["labName", "nablNumber", "gstNumber", "pathologistName", "labAddress", "city", "state", "pincode"],
  ambulance_provider: ["providerName", "providerType", "address", "city", "state", "pincode"],
  home_care_provider: ["providerName", "providerType", "qualification", "experience", "categories", "address", "city", "state", "pincode"],
};

// License identifiers are accepted only once, at registration.
const registrationOnlyFields = {
  patient: [],
  doctor: ["registrationNumber"],
  medical_store: ["drugLicenseNumber"],
  delivery_boy: ["drivingLicenseNumber"],
  lab_partner: ["labLicenseNumber"],
  ambulance_provider: ["registrationNumber"],
  home_care_provider: ["registrationNumber"],
};

const pickFields = (source, fields) =>
  Object.fromEntries(
    fields
      .filter((field) => source[field] !== undefined && source[field] !== "")
      .map((field) => [field, source[field]]),
  );

// Sent once after sign-up. Partners are told their account waits for admin approval.
const sendWelcomeEmail = async (user) => {
  const partner = user.role !== "patient";
  const { html, text } = renderEmail({
    heading: `Welcome to Health Saathi, ${user.fullName.split(" ")[0]}!`,
    paragraphs: partner
      ? [
          "Your account has been created.",
          "Our team will check your licence/registration details and approve your account; we will email you when it is approved. If you have not uploaded your licence yet, please upload it from your dashboard.",
        ]
      : [
          "Your account has been created. You can now order medicines, book doctor consultations, lab tests and more.",
        ],
    button: { label: "Open Health Saathi", url: clientUrl() },
    footer: "If you did not create this account, please contact us from the Contact Us page.",
  });
  await sendEmail({ to: user.email, subject: "Welcome to Health Saathi", html, text });
};

export const register = async (req, res, next) => {
  const body = req.body || {};
  const errors = validateCredentials(body);
  const imageError = body.profileImage === undefined ? "" : validateProfileImage(body.profileImage);
  if (imageError) errors.push(imageError);
  if (body.acceptedTerms !== true) errors.push("Please accept the Terms of Service and Privacy Policy.");
  // The proof returned by POST /auth/otp/verify must be for this exact email.
  const emailVerified = isValidVerificationProof(body.verification?.email, normaliseEmail(body.email));
  if (isEmailVerificationRequired() && !emailVerified) {
    errors.push("Please verify your email address with the code we send you.");
  }
  if (errors.length) return res.status(400).json({ message: "Please check the registration details.", errors });

  // Refer & earn: a friend's code typed at sign-up (patients only; an unknown code is an error).
  let referrer = null;
  if (typeof body.referralCode === "string" && body.referralCode.trim()) {
    referrer = body.role === "patient" ? await findReferrer(body.referralCode).catch(() => null) : null;
    if (!referrer) return res.status(400).json({ message: "This referral code is not valid.", errors: ["This referral code is not valid."] });
  }

  let user;
  try {
    user = await User.create({
      fullName: body.fullName.trim(),
      email: body.email.trim().toLowerCase(),
      mobile: body.mobile.trim(),
      password: body.password,
      role: body.role,
      profileImage: body.profileImage || "",
      termsAcceptedAt: new Date(),
      emailVerifiedAt: emailVerified ? new Date() : undefined,
      termsVersion: LEGAL_VERSION,
      referredBy: referrer?._id ?? null,
    });

    const profileFields = pickFields(body.profile || {}, [
      ...editableProfileFields[body.role],
      ...registrationOnlyFields[body.role],
    ]);
    if (body.role === "doctor") {
      profileFields.name = user.fullName;
      profileFields.profileImage = user.profileImage;
    }
    await profileModels[body.role].create({ ...profileFields, user: user._id });

    if (user.role === "patient") await ensureReferralCode(user).catch(() => {});
    const session = await issueSession(user, req);
    sendWelcomeEmail(user).catch(() => {});
    if (user.role !== "patient") inBackground(notifyAdminsNewPartner(user));
    return res.status(201).json({ message: "Registration successful.", ...session, user });
  } catch (error) {
    if (user) {
      await Promise.all([
        User.deleteOne({ _id: user._id }),
        ...Object.values(profileModels).map((Model) => Model.deleteOne({ user: user._id })),
      ]);
    }
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, mobile, password } = req.body || {};
    const identity = typeof email === "string"
      ? { email: email.trim().toLowerCase() }
      : typeof mobile === "string"
        ? { mobile: mobile.trim() }
        : null;
    if (!identity || typeof password !== "string" || password.length === 0) {
      return res.status(400).json({ message: "Provide an email or mobile number and password." });
    }

    const user = await User.findOne(identity).select("+password +tokenVersion");
    if (!user || !user.isActive || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "The supplied credentials are not valid." });
    }
    // Admins must also give their access code, so they sign in on the admin page only.
    if (user.role === "admin") {
      return res.status(403).json({ message: "Admin accounts sign in on the admin login page (/admin/login)." });
    }

    return res.json({
      message: "Login successful.",
      ...(await issueSession(user, req)),
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const Model = profileModels[req.user.role];
    const profile = Model ? await Model.findOne({ user: req.user._id }).select("-__v") : null;
    return res.json({ user: req.user, profile });
  } catch (error) {
    return next(error);
  }
};

export const updateMe = async (req, res, next) => {
  try {
    const body = req.body || {};
    if (body.fullName !== undefined) {
      if (typeof body.fullName !== "string" || body.fullName.trim().length < 2) {
        return res.status(400).json({ message: "Full name must contain at least 2 characters." });
      }
      req.user.fullName = body.fullName.trim();
    }
    if (body.profileImage !== undefined) {
      const imageError = validateProfileImage(body.profileImage);
      if (imageError) return res.status(400).json({ message: imageError });
      req.user.profileImage = body.profileImage;
    }
    if (req.user.isModified()) await req.user.save();

    const Model = profileModels[req.user.role];
    if (!Model) return res.json({ message: "Profile updated.", user: req.user, profile: null });
    const updates = pickFields(body.profile || {}, editableProfileFields[req.user.role]);
    if (req.user.role === "doctor") {
      // "Hindi, English" from a text box becomes a list.
      if (typeof updates.languages === "string") {
        updates.languages = updates.languages.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 10);
      }
      if (body.profile?.about === "") updates.about = "";
      updates.name = req.user.fullName;
      updates.profileImage = req.user.profileImage;
    }
    const profile = await Model.findOneAndUpdate(
      { user: req.user._id },
      { $set: updates },
      { returnDocument: "after", runValidators: true },
    ).select("-__v");

    return res.json({ message: "Profile updated.", user: req.user, profile });
  } catch (error) {
    return next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
      return res.status(400).json({ message: "Provide your current password and a new password." });
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({ message: "New password must be between 8 and 128 characters." });
    }
    const user = await User.findById(req.user._id).select("+password +tokenVersion");
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ message: "Your current password is incorrect." });
    }
    if (await user.comparePassword(newPassword)) {
      return res.status(400).json({ message: "Choose a password different from your current one." });
    }
    user.password = newPassword;
    await user.save();
    // Every other device is signed out; this one gets a fresh session.
    await revokeAllSessions(user._id);
    return res.json({ message: "Password changed.", ...(await issueSession(user, req)) });
  } catch (error) {
    return next(error);
  }
};

// Emails a one-time reset link. Always answers the same way so the response
// never reveals whether an email address has an account.
export const forgotPassword = async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    const user = await User.findOne({ email, isActive: true });
    if (user) {
      const token = randomBytes(32).toString("hex");
      user.passwordResetTokenHash = hashToken(token);
      user.passwordResetExpiresAt = new Date(Date.now() + RESET_WINDOW_MS);
      await user.save();
      const link = `${clientUrl()}/reset-password?token=${token}`;
      const { html, text } = renderEmail({
        heading: "Reset your password",
        paragraphs: [
          `Hi ${user.fullName}, we received a request to reset your Health Saathi password.`,
          "This link works once and expires in 30 minutes.",
        ],
        button: { label: "Choose a new password", url: link },
        footer: "If you did not ask for this, you can ignore this email. Your password stays the same.",
      });
      await sendEmail({ to: user.email, subject: "Reset your Health Saathi password", html, text });
    }
    return res.json({ message: "If an account exists for this email, a reset link has been sent. Check your inbox and spam folder." });
  } catch (error) {
    return next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json({ message: "This reset link is invalid. Please request a new one." });
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
      return res.status(400).json({ message: "Password must be between 8 and 128 characters." });
    }
    const user = await User.findOne({
      passwordResetTokenHash: hashToken(token),
      passwordResetExpiresAt: { $gt: new Date() },
      isActive: true,
    }).select("+passwordResetTokenHash +passwordResetExpiresAt");
    if (!user) {
      return res.status(400).json({ message: "This reset link has expired or was already used. Please request a new one." });
    }
    user.password = password; // the save hook also signs out every existing session
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();
    await revokeAllSessions(user._id);
    return res.json({ message: "Password updated. You can now sign in with your new password." });
  } catch (error) {
    return next(error);
  }
};

// Swaps a refresh token for a new access token (and a new refresh token).
export const refresh = async (req, res, next) => {
  try {
    const { token, refreshToken, user } = await rotateSession(req.body?.refreshToken, req);
    return res.json({ token, refreshToken, user });
  } catch (error) {
    if (error instanceof SessionError) return res.status(error.status).json({ message: error.message });
    return next(error);
  }
};

// Ends this device's session. Works without an access token, so an expired one can still sign out.
export const logout = async (req, res, next) => {
  try {
    await revokeSession(req.body?.refreshToken);
    return res.json({ message: "Logout successful." });
  } catch (error) {
    return next(error);
  }
};

// Signs the account out on every phone and browser.
export const logoutEverywhere = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("+tokenVersion");
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();
    await revokeAllSessions(user._id);
    return res.json({ message: "Signed out on all devices." });
  } catch (error) {
    return next(error);
  }
};

// A separate session for the website opened inside the mobile app, so the two never
// fight over the same refresh token.
export const createLinkedSession = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select("+tokenVersion");
    return res.status(201).json({ ...(await issueSession(user, req)), user });
  } catch (error) {
    return next(error);
  }
};

// What would stop the account being deleted right now (shown before the person confirms).
export const getDeletionCheck = async (req, res, next) => {
  try {
    const blockers = await deletionBlockers(req.user);
    return res.json({ canDelete: blockers.length === 0, blockers });
  } catch (error) {
    return next(error);
  }
};

// Permanently deletes the signed-in account. Body: { password, confirm: "DELETE" }.
export const deleteMe = async (req, res, next) => {
  try {
    const { password, confirm } = req.body || {};
    if (confirm !== "DELETE") {
      return res.status(400).json({ message: 'Type DELETE to confirm that you want to delete your account.' });
    }
    const user = await User.findById(req.user._id).select("+password");
    if (typeof password !== "string" || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Your password is incorrect." });
    }
    const blockers = await deletionBlockers(user);
    if (blockers.length) {
      return res.status(409).json({ message: blockers[0], blockers });
    }
    const email = user.email;
    const name = user.fullName;
    await deleteAccountData(user._id);
    const { html, text } = renderEmail({
      heading: "Your account was deleted",
      paragraphs: [
        `Hi ${name}, your Health Saathi account and personal data have been deleted as you asked.`,
        "Invoices and consultation notes that the law requires us to keep are stored without your name.",
      ],
      footer: "If you did not do this, contact support immediately.",
    });
    sendEmail({ to: email, subject: "Your Health Saathi account was deleted", html, text });
    return res.json({ message: "Your account has been deleted." });
  } catch (error) {
    return next(error);
  }
};
