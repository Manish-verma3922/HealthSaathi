import User from "../models/User.js";
import PatientProfile from "../models/PatientProfile.js";
import DoctorProfile from "../models/DoctorProfile.js";
import MedicalStoreProfile from "../models/MedicalStoreProfile.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import AmbulanceProviderProfile from "../models/AmbulanceProviderProfile.js";
import { LEGAL_VERSION, createAccessToken, validateCredentials } from "../utils/auth.js";
import { validateProfileImage } from "../utils/image.js";
import { createHash, randomBytes } from "node:crypto";
import { clientUrl, renderEmail, sendEmail } from "../utils/email.js";
import { isEmailVerificationRequired, isValidVerificationProof, normaliseEmail } from "../utils/otp.js";

const RESET_WINDOW_MS = 30 * 60 * 1000;
const hashToken = (token) => createHash("sha256").update(token).digest("hex");

const profileModels = {
  patient: PatientProfile,
  doctor: DoctorProfile,
  medical_store: MedicalStoreProfile,
  delivery_boy: DeliveryBoyProfile,
  lab_partner: LabPartnerProfile,
  ambulance_provider: AmbulanceProviderProfile,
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
};

// License identifiers are accepted only once, at registration.
const registrationOnlyFields = {
  patient: [],
  doctor: ["registrationNumber"],
  medical_store: ["drugLicenseNumber"],
  delivery_boy: ["drivingLicenseNumber"],
  lab_partner: ["labLicenseNumber"],
  ambulance_provider: ["registrationNumber"],
};

const pickFields = (source, fields) =>
  Object.fromEntries(
    fields
      .filter((field) => source[field] !== undefined && source[field] !== "")
      .map((field) => [field, source[field]]),
  );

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

    const token = createAccessToken(user);
    return res.status(201).json({ message: "Registration successful.", token, user });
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
      token: createAccessToken(user),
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
    // Older tokens are now rejected, so hand back a fresh one for this device.
    return res.json({ message: "Password changed.", token: createAccessToken(user) });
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
    return res.json({ message: "Password updated. You can now sign in with your new password." });
  } catch (error) {
    return next(error);
  }
};

export const logout = (_req, res) =>
  res.json({ message: "Logout successful. Remove the bearer token from the client." });
