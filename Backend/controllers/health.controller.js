import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import FamilyMember from "../models/FamilyMember.js";
import MedicalRecord, { RECORD_CATEGORIES } from "../models/MedicalRecord.js";
import PatientProfile from "../models/PatientProfile.js";
import Prescription from "../models/Prescription.js";
import LabBooking from "../models/LabBooking.js";
import { streamReport } from "./labBooking.controller.js";
import { MAX_PRESCRIPTION_BYTES, detectFileType, openFile, saveFile } from "../utils/prescriptionFiles.js";
import { personDetails, readHealthInput, resolvePerson } from "../utils/health.js";
import { logAccess } from "../utils/accessLog.js";
import AccessLog from "../models/AccessLog.js";
import { recentVitalsFor } from "./vital.controller.js";

const RECORD_BUCKET = "medical_records";
const RECORD_FIELDS = "member title category recordDate notes fileName mimeType size createdAt";

// ?member=<id> (or "self" / empty for the account holder).
const loadPerson = async (req, res) => {
  const person = await resolvePerson(req.user, req.query.member ?? req.body?.member);
  if (person.error) {
    res.status(person.status).json({ message: person.error });
    return null;
  }
  return person;
};

// Everything in one place: health profile, consultations with prescriptions, reports.
export const getHealthRecords = async (req, res, next) => {
  try {
    const person = await loadPerson(req, res);
    if (!person) return undefined;
    const memberFilter = person.member ? person.member._id : null;
    const [details, consultations, records, uploads] = await Promise.all([
      personDetails(req.user, person.member),
      Appointment.find({ patient: req.user._id, member: memberFilter, status: { $in: ["confirmed", "completed"] } })
        .select("doctor scheduledAt completedAt status consultationMode patientNote doctorNote ePrescription")
        .populate("doctor", "name specialization profileImage")
        .sort({ scheduledAt: -1 })
        .limit(100)
        .lean(),
      MedicalRecord.find({ patient: req.user._id, member: memberFilter }).select(RECORD_FIELDS).sort({ recordDate: -1, createdAt: -1 }).limit(200).lean(),
      // Prescriptions the account holder uploaded for orders are kept with their own records.
      person.member ? [] : Prescription.find({ patient: req.user._id, source: { $ne: "doctor" } })
        .select("fileName mimeType size createdAt").sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    return res.json({ person: details, consultations, records, uploadedPrescriptions: uploads });
  } catch (error) {
    return next(error);
  }
};

// Updates blood group, allergies, conditions, medicines, height and weight
// (and the emergency contact for the account holder).
export const updateHealthProfile = async (req, res, next) => {
  try {
    const person = await loadPerson(req, res);
    if (!person) return undefined;
    const { set, unset, error } = readHealthInput(req.body, { allowEmergencyContact: !person.member });
    if (error) return res.status(400).json({ message: error });
    const update = { $set: set, ...(Object.keys(unset).length && { $unset: unset }) };
    if (person.member) {
      await FamilyMember.updateOne({ _id: person.member._id }, update, { runValidators: true });
    } else {
      const result = await PatientProfile.updateOne({ user: req.user._id }, update, { runValidators: true });
      if (!result.matchedCount) return res.status(404).json({ message: "Complete your patient profile first." });
    }
    return res.json({ message: "Health details saved.", person: await personDetails(req.user, person.member && person.member._id) });
  } catch (error) {
    return next(error);
  }
};

// Body: { member, title, category, recordDate, notes, fileName, data (base64 or data: URL) }.
export const uploadRecord = async (req, res, next) => {
  try {
    const person = await loadPerson(req, res);
    if (!person) return undefined;
    const { title, category, recordDate, notes, fileName, data } = req.body || {};
    const cleanTitle = typeof title === "string" ? title.trim().slice(0, 120) : "";
    if (!cleanTitle) return res.status(400).json({ message: "Give the report a title, e.g. Blood test." });
    if (category !== undefined && !RECORD_CATEGORIES.includes(category)) return res.status(400).json({ message: "Choose a valid report type." });
    let date;
    if (recordDate) {
      date = new Date(String(recordDate).slice(0, 10));
      if (Number.isNaN(date.getTime()) || date > new Date(Date.now() + 86_400_000)) return res.status(400).json({ message: "Enter a valid report date." });
    }
    if (typeof data !== "string" || !data) return res.status(400).json({ message: "Choose a file to upload." });
    const base64 = data.replace(/^data:[^;]+;base64,/, "");
    if (!/^[A-Za-z0-9+/]+=*$/.test(base64)) return res.status(400).json({ message: "The file could not be read." });
    const buffer = Buffer.from(base64, "base64");
    if (!buffer.length) return res.status(400).json({ message: "The file is empty." });
    if (buffer.length > MAX_PRESCRIPTION_BYTES) return res.status(413).json({ message: "Reports must be 5 MB or smaller." });
    const mimeType = detectFileType(buffer);
    if (!mimeType) return res.status(415).json({ message: "Upload a photo (JPG or PNG) or a PDF." });
    const safeName = (typeof fileName === "string" && fileName.trim() ? fileName.trim() : "report").replace(/[^\w.\- ]+/g, "_").slice(0, 120);
    const fileId = await saveFile(buffer, { fileName: safeName, mimeType, ownerId: req.user._id }, RECORD_BUCKET);
    const record = await MedicalRecord.create({
      patient: req.user._id,
      member: person.member?._id ?? null,
      title: cleanTitle,
      category: category || "other",
      recordDate: date,
      notes: typeof notes === "string" ? notes.trim().slice(0, 500) : "",
      fileId,
      fileName: safeName,
      mimeType,
      size: buffer.length,
    });
    const { fileId: _hidden, ...result } = record.toObject();
    return res.status(201).json({ message: "Report saved to health records.", record: result });
  } catch (error) {
    return next(error);
  }
};

const streamRecord = (res, record, next) => {
  res.set({
    "Content-Type": record.mimeType,
    "Content-Disposition": `inline; filename="${record.fileName.replace(/"/g, "")}"`,
    "Cache-Control": "private, no-store",
  });
  const stream = openFile(record.fileId, RECORD_BUCKET);
  stream.once("error", next);
  return stream.pipe(res);
};

export const downloadRecord = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.recordId)) return res.status(400).json({ message: "Report identifier is invalid." });
    const record = await MedicalRecord.findOne({ _id: req.params.recordId, patient: req.user._id }).lean();
    if (!record) return res.status(404).json({ message: "Report was not found." });
    logAccess(req, { subject: record.patient, action: "medical_record.view", resourceId: record._id });
    return streamRecord(res, record, next);
  } catch (error) {
    return next(error);
  }
};

// The patient's own list of who opened their health data (doctors, pharmacies, admins).
export const getMyAccessLog = async (req, res, next) => {
  try {
    const entries = await AccessLog.find({ subject: req.user._id })
      .populate("actor", "fullName role")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({
      count: entries.length,
      entries: entries.map((entry) => ({
        _id: entry._id,
        action: entry.action,
        createdAt: entry.createdAt,
        by: entry.actor ? { name: entry.actor.fullName, role: entry.actor.role } : { name: "Deleted user", role: entry.actorRole },
      })),
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteRecord = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.recordId)) return res.status(400).json({ message: "Report identifier is invalid." });
    const record = await MedicalRecord.findOneAndDelete({ _id: req.params.recordId, patient: req.user._id }).lean();
    if (!record) return res.status(404).json({ message: "Report was not found." });
    await new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: RECORD_BUCKET }).delete(record.fileId).catch(() => {});
    return res.json({ message: "Report deleted." });
  } catch (error) {
    return next(error);
  }
};

// ---------- Doctor view (inside a consultation; see consultation.routes.js) ----------

// The doctor of a confirmed or completed consultation sees that patient's health
// details and reports, so they can treat safely (allergies, past reports).
export const getConsultationHealth = async (req, res, next) => {
  try {
    if (req.myRole !== "doctor") return res.status(403).json({ message: "Only the doctor sees this summary." });
    if (!["confirmed", "completed"].includes(req.appointment.status)) {
      return res.status(409).json({ message: "Patient records open once you confirm the appointment." });
    }
    const patientId = req.appointment.patient._id;
    const member = req.appointment.member ?? null;
    const [person, records, labReports, vitals] = await Promise.all([
      personDetails(patientId, member),
      MedicalRecord.find({ patient: patientId, member }).select(RECORD_FIELDS).sort({ recordDate: -1, createdAt: -1 }).limit(50).lean(),
      // Lab reports the patient chose to share with their doctors.
      LabBooking.find({ patient: patientId, member, sharedWithDoctors: true, "report.uploadedAt": { $exists: true } })
        .select("items.name report.fileName report.uploadedAt report.verifiedBy lab")
        .populate("lab", "labName")
        .sort({ "report.uploadedAt": -1 })
        .limit(20)
        .lean(),
      // Home BP / sugar / weight readings, so the doctor sees the trend.
      recentVitalsFor(patientId, member),
    ]);
    const { emergencyContact: _contact, ...summary } = person ?? {};
    logAccess(req, { subject: patientId, action: "health_profile.view", resourceId: req.appointment._id });
    return res.json({ person: summary, records, labReports, vitals });
  } catch (error) {
    return next(error);
  }
};

export const downloadConsultationLabReport = async (req, res, next) => {
  try {
    if (req.myRole !== "doctor" || !["confirmed", "completed"].includes(req.appointment.status)) {
      return res.status(404).json({ message: "Report was not found." });
    }
    if (!mongoose.isValidObjectId(req.params.bookingId)) return res.status(400).json({ message: "Report identifier is invalid." });
    const booking = await LabBooking.findOne({
      _id: req.params.bookingId,
      patient: req.appointment.patient._id,
      member: req.appointment.member ?? null,
      sharedWithDoctors: true,
      "report.fileId": { $exists: true },
    }).lean();
    if (!booking) return res.status(404).json({ message: "Report was not found." });
    logAccess(req, { subject: booking.patient, action: "lab_report.view", resourceId: booking._id });
    return streamReport(res, booking, next);
  } catch (error) {
    return next(error);
  }
};

export const downloadConsultationRecord = async (req, res, next) => {
  try {
    if (req.myRole !== "doctor" || !["confirmed", "completed"].includes(req.appointment.status)) {
      return res.status(404).json({ message: "Report was not found." });
    }
    if (!mongoose.isValidObjectId(req.params.recordId)) return res.status(400).json({ message: "Report identifier is invalid." });
    const record = await MedicalRecord.findOne({
      _id: req.params.recordId,
      patient: req.appointment.patient._id,
      member: req.appointment.member ?? null,
    }).lean();
    if (!record) return res.status(404).json({ message: "Report was not found." });
    return streamRecord(res, record, next);
  } catch (error) {
    return next(error);
  }
};
