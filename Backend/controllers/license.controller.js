import mongoose from "mongoose";
import LicenseDocument from "../models/LicenseDocument.js";
import User from "../models/User.js";
import { MAX_PRESCRIPTION_BYTES, detectFileType, openFile, saveFile } from "../utils/prescriptionFiles.js";
import { logAccess } from "../utils/accessLog.js";

const BUCKET = "licenses";
export const PARTNER_ROLES = ["doctor", "medical_store", "delivery_boy", "lab_partner", "ambulance_provider", "home_care_provider"];
const PUBLIC_FIELDS = "fileName mimeType size createdAt updatedAt";

// What each partner should upload.
export const LICENSE_LABELS = {
  doctor: "Medical council registration certificate",
  medical_store: "Drug licence (Form 20/21)",
  delivery_boy: "Driving licence",
  lab_partner: "Lab licence or NABL certificate",
  ambulance_provider: "Ambulance / agency registration certificate",
  home_care_provider: "Nursing / physiotherapy council certificate or agency registration",
};

// Partners must have a document on file before an admin can approve them.
// Set REQUIRE_LICENSE_DOCUMENTS=false to approve without one (e.g. while testing).
export const isLicenseRequired = () => {
  const setting = String(process.env.REQUIRE_LICENSE_DOCUMENTS ?? "").trim().toLowerCase();
  if (setting === "false" || setting === "off") return false;
  if (setting === "true" || setting === "on") return true;
  return process.env.NODE_ENV !== "test";
};

// Adds `license` ({ fileName, mimeType, createdAt } or null) to partner profiles for the admin lists.
export const attachLicenseInfo = async (profiles) => {
  const ids = profiles.map((profile) => profile.user?._id ?? profile.user).filter(Boolean);
  const documents = await LicenseDocument.find({ user: { $in: ids } }).select(`user ${PUBLIC_FIELDS}`).lean();
  const byUser = new Map(documents.map(({ user, ...document }) => [String(user), document]));
  return profiles.map((profile) => ({ ...profile, license: byUser.get(String(profile.user?._id ?? profile.user)) ?? null }));
};

export const hasLicenseDocument = (userId) => LicenseDocument.exists({ user: userId });

// Returns an error message when `userId` cannot be approved yet, or "".
export const licenseApprovalError = async (userId) => {
  if (!isLicenseRequired() || !userId) return "";
  return (await hasLicenseDocument(userId))
    ? ""
    : "This partner has not uploaded their licence document yet. Ask them to upload it from their account page.";
};

// Body: { fileName, data } with data as base64 or a data: URL (PDF, JPG or PNG, up to 5 MB).
export const uploadMyLicense = async (req, res, next) => {
  try {
    if (!PARTNER_ROLES.includes(req.user.role)) {
      return res.status(403).json({ message: "Only partner accounts upload a licence." });
    }
    const { fileName, data } = req.body || {};
    if (typeof data !== "string" || !data) return res.status(400).json({ message: "Choose your licence file to upload." });
    const base64 = data.replace(/^data:[^;]+;base64,/, "");
    if (!/^[A-Za-z0-9+/]+=*$/.test(base64)) return res.status(400).json({ message: "The file could not be read." });
    const buffer = Buffer.from(base64, "base64");
    if (!buffer.length) return res.status(400).json({ message: "The file is empty." });
    if (buffer.length > MAX_PRESCRIPTION_BYTES) return res.status(413).json({ message: "Licence files must be 5 MB or smaller." });
    const mimeType = detectFileType(buffer);
    if (!mimeType) return res.status(415).json({ message: "Upload a clear photo (JPG or PNG) or a PDF of your licence." });

    const safeName = (typeof fileName === "string" && fileName.trim() ? fileName.trim() : "licence")
      .replace(/[^\w.\- ]+/g, "_")
      .slice(0, 120);
    const fileId = await saveFile(buffer, { fileName: safeName, mimeType, ownerId: req.user._id }, BUCKET);
    const previous = await LicenseDocument.findOne({ user: req.user._id }).select("fileId").lean();
    const document = await LicenseDocument.findOneAndUpdate(
      { user: req.user._id },
      { $set: { fileId, fileName: safeName, mimeType, size: buffer.length } },
      { upsert: true, returnDocument: "after", runValidators: true },
    ).select(PUBLIC_FIELDS);
    if (previous?.fileId) {
      new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: BUCKET }).delete(previous.fileId).catch(() => {});
    }
    return res.status(201).json({ message: "Licence uploaded. An admin will check it shortly.", license: document });
  } catch (error) {
    return next(error);
  }
};

export const getMyLicense = async (req, res, next) => {
  try {
    const license = await LicenseDocument.findOne({ user: req.user._id }).select(PUBLIC_FIELDS).lean();
    return res.json({
      license,
      label: LICENSE_LABELS[req.user.role] ?? "",
      required: PARTNER_ROLES.includes(req.user.role),
    });
  } catch (error) {
    return next(error);
  }
};

const streamLicense = async (req, res, next, userId) => {
  try {
    if (!mongoose.isValidObjectId(userId)) return res.status(400).json({ message: "User identifier is invalid." });
    const license = await LicenseDocument.findOne({ user: userId }).lean();
    if (!license) return res.status(404).json({ message: "No licence document has been uploaded." });
    if (req.user.role === "admin") logAccess(req, { subject: userId, action: "license.view", resourceId: license._id });
    res.set({
      "Content-Type": license.mimeType,
      "Content-Disposition": `inline; filename="${license.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    });
    const stream = openFile(license.fileId, BUCKET);
    stream.once("error", next);
    return stream.pipe(res);
  } catch (error) {
    return next(error);
  }
};

export const downloadMyLicense = (req, res, next) => streamLicense(req, res, next, req.user._id);

// Admin: GET /api/admin/users/:userId/license (meta) and /license/file (the document).
export const adminGetLicense = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) return res.status(400).json({ message: "User identifier is invalid." });
    const [user, license] = await Promise.all([
      User.findById(req.params.userId).select("fullName role").lean(),
      LicenseDocument.findOne({ user: req.params.userId }).select(PUBLIC_FIELDS).lean(),
    ]);
    if (!user) return res.status(404).json({ message: "User was not found." });
    return res.json({ license, label: LICENSE_LABELS[user.role] ?? "" });
  } catch (error) {
    return next(error);
  }
};

export const adminDownloadLicense = (req, res, next) => streamLicense(req, res, next, req.params.userId);
