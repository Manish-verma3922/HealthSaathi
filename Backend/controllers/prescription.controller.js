import mongoose from "mongoose";
import Order from "../models/Order.js";
import RxRequest from "../models/RxRequest.js";
import Pharmacy from "../models/Pharmacy.js";
import DoctorProfile from "../models/DoctorProfile.js";
import Prescription, { prescriptionExpiry, prescriptionMaxOrders } from "../models/Prescription.js";
import { logAccess } from "../utils/accessLog.js";
import { MAX_PRESCRIPTION_BYTES, detectFileType, openFile, saveFile } from "../utils/prescriptionFiles.js";

const PUBLIC_FIELDS = "fileName mimeType size source appointment createdAt validUntil ordersPlaced";

// Upload body: { fileName, data } where data is the file as base64 (optionally a data: URL).
export const uploadPrescription = async (req, res, next) => {
  try {
    const { fileName, data } = req.body || {};
    if (typeof data !== "string" || !data) {
      return res.status(400).json({ message: "Choose a prescription file to upload." });
    }
    const base64 = data.replace(/^data:[^;]+;base64,/, "");
    if (!/^[A-Za-z0-9+/]+=*$/.test(base64)) return res.status(400).json({ message: "The file could not be read." });
    const buffer = Buffer.from(base64, "base64");
    if (buffer.length === 0) return res.status(400).json({ message: "The file is empty." });
    if (buffer.length > MAX_PRESCRIPTION_BYTES) {
      return res.status(413).json({ message: "Prescription files must be 5 MB or smaller." });
    }
    const mimeType = detectFileType(buffer);
    if (!mimeType) return res.status(415).json({ message: "Upload a clear photo (JPG or PNG) or a PDF of your prescription." });

    const safeName = (typeof fileName === "string" && fileName.trim() ? fileName.trim() : "prescription")
      .replace(/[^\w.\- ]+/g, "_")
      .slice(0, 120);
    const fileId = await saveFile(buffer, { fileName: safeName, mimeType, ownerId: req.user._id });
    const prescription = await Prescription.create({
      patient: req.user._id,
      fileId,
      fileName: safeName,
      mimeType,
      size: buffer.length,
    });
    return res.status(201).json({
      message: "Prescription uploaded.",
      prescription: {
        _id: prescription._id, fileName: safeName, mimeType, size: buffer.length, createdAt: prescription.createdAt,
        validUntil: prescription.validUntil, ordersPlaced: 0,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyPrescriptions = async (req, res, next) => {
  try {
    const found = await Prescription.find({ patient: req.user._id }).select(PUBLIC_FIELDS).sort({ createdAt: -1 }).limit(50).lean();
    const now = new Date();
    const maxOrders = prescriptionMaxOrders();
    // usable: still valid and not used up, so the checkout can offer only these.
    const prescriptions = found.map((item) => {
      const validUntil = prescriptionExpiry(item);
      return { ...item, validUntil, usable: validUntil > now && (item.ordersPlaced ?? 0) < maxOrders };
    });
    return res.json({ count: prescriptions.length, prescriptions, maxOrders });
  } catch (error) {
    return next(error);
  }
};

// Who may open a prescription: the patient, an admin, the doctor who issued it,
// or a store that received an order with it.
const canView = async (user, prescription) => {
  if (user.role === "admin" || String(prescription.patient) === String(user._id)) return true;
  if (user.role === "doctor") {
    return Boolean(prescription.doctor && await DoctorProfile.exists({ _id: prescription.doctor, user: user._id }));
  }
  if (user.role !== "medical_store") return false;
  const pharmacy = await Pharmacy.findOne({ owner: user._id }).select("_id").lean();
  if (!pharmacy) return false;
  // A store sees it once it received an order with it, or a "make my cart" request.
  return Boolean(await Order.exists({ pharmacy: pharmacy._id, prescription: prescription._id })
    || await RxRequest.exists({ pharmacy: pharmacy._id, prescription: prescription._id }));
};

export const downloadPrescription = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.prescriptionId)) {
      return res.status(400).json({ message: "Prescription identifier is invalid." });
    }
    const prescription = await Prescription.findById(req.params.prescriptionId).lean();
    // Not found and not allowed look the same, so ids cannot be probed.
    if (!prescription || !(await canView(req.user, prescription))) {
      return res.status(404).json({ message: "Prescription was not found." });
    }
    logAccess(req, { subject: prescription.patient, action: "prescription.view", resourceId: prescription._id });
    res.set({
      "Content-Type": prescription.mimeType,
      "Content-Disposition": `inline; filename="${prescription.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    });
    const stream = openFile(prescription.fileId);
    stream.once("error", next);
    return stream.pipe(res);
  } catch (error) {
    return next(error);
  }
};
