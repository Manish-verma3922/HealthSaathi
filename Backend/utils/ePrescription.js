// Doctor e-prescriptions: reading the doctor's input, storing the PDF copy, and
// finding nearby pharmacies that stock the prescribed medicines.
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import Medicine from "../models/Medicine.js";
import PatientProfile from "../models/PatientProfile.js";
import Pharmacy from "../models/Pharmacy.js";
import Prescription from "../models/Prescription.js";
import User from "../models/User.js";
import FamilyMember from "../models/FamilyMember.js";
import { distanceFrom, distanceInKm } from "./geo.js";
import { findServiceArea } from "./serviceArea.js";
import { saveFile } from "./prescriptionFiles.js";
import { renderPrescriptionPdf } from "./prescriptionPdf.js";

export const MAX_PRESCRIPTION_ITEMS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

// Validates `body.prescription` from the doctor. Returns { prescription } (null when the
// doctor left it empty) or { error } with a message for the doctor.
export const readPrescriptionInput = (input) => {
  if (input === undefined || input === null) return { prescription: null };
  if (typeof input !== "object" || Array.isArray(input)) return { error: "Prescription details are invalid." };
  const rawItems = input.items ?? [];
  if (!Array.isArray(rawItems)) return { error: "Prescription medicines must be a list." };
  // Rows the doctor added but left blank are ignored.
  const filled = rawItems.filter((item) => item && typeof item === "object"
    && [item.name, item.dosage, item.frequency, item.instructions].some((value) => typeof value === "string" && value.trim()));
  if (filled.length > MAX_PRESCRIPTION_ITEMS) return { error: `A prescription can list up to ${MAX_PRESCRIPTION_ITEMS} medicines.` };

  const items = [];
  for (const [index, item] of filled.entries()) {
    const name = text(item.name, 120);
    if (!name) return { error: `Enter the medicine name on line ${index + 1}.` };
    let durationDays;
    if (item.durationDays !== undefined && item.durationDays !== null && item.durationDays !== "") {
      durationDays = Number(item.durationDays);
      if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 365) {
        return { error: `Days for ${name} must be a whole number from 1 to 365.` };
      }
    }
    items.push({
      name,
      dosage: text(item.dosage, 60),
      frequency: text(item.frequency, 60),
      ...(durationDays && { durationDays }),
      instructions: text(item.instructions, 200),
    });
  }

  let followUpOn;
  if (input.followUpOn) {
    // A calendar date "YYYY-MM-DD", stored as midday IST so it never shifts a day.
    if (typeof input.followUpOn !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input.followUpOn)) {
      return { error: "Follow-up date is invalid." };
    }
    followUpOn = new Date(`${input.followUpOn}T12:00:00+05:30`);
    if (Number.isNaN(followUpOn.getTime()) || followUpOn.getTime() < Date.now() - DAY_MS || followUpOn.getTime() > Date.now() + 366 * DAY_MS) {
      return { error: "Choose a follow-up date within the next year." };
    }
  }

  const diagnosis = text(input.diagnosis, 300);
  if (!items.length && !diagnosis && !followUpOn) return { prescription: null };
  return { prescription: { diagnosis, items, ...(followUpOn && { followUpOn }) } };
};

// Renders the e-prescription PDF of a completed appointment: { filename, content }.
export const buildPrescriptionPdf = async (appointment) => {
  const [doctor, account, profile] = await Promise.all([
    DoctorProfile.findById(appointment.doctor).lean(),
    User.findById(appointment.patient).select("fullName mobile").lean(),
    appointment.member
      ? FamilyMember.findById(appointment.member).select("fullName mobile dateOfBirth gender").lean()
      : PatientProfile.findOne({ user: appointment.patient }).select("dateOfBirth gender").lean(),
  ]);
  // A family member's prescription carries their name; the account holder's mobile is the contact.
  const patient = {
    fullName: appointment.patientName || account?.fullName,
    mobile: (appointment.member && profile?.mobile) || account?.mobile,
  };
  const content = await renderPrescriptionPdf({ appointment, doctor, patient, profile });
  return { filename: `Prescription-${String(appointment._id).slice(-8).toUpperCase()}.pdf`, content };
};

// Renders the PDF for a completed appointment's e-prescription and saves it as a
// Prescription the patient owns (so it can be attached to a medicine order).
// Does nothing when the file already exists. Returns the Prescription id or null.
export const ensurePrescriptionFile = async (appointmentId) => {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment?.ePrescription?.issuedAt) return null;
  if (appointment.ePrescription.file) return appointment.ePrescription.file;

  const { filename: fileName, content: buffer } = await buildPrescriptionPdf(appointment);
  const fileId = await saveFile(buffer, { fileName, mimeType: "application/pdf", ownerId: appointment.patient });
  const prescription = await Prescription.create({
    patient: appointment.patient,
    fileId,
    fileName,
    mimeType: "application/pdf",
    size: buffer.length,
    source: "doctor",
    doctor: appointment.doctor,
    appointment: appointment._id,
  });
  // Another request may have made the file at the same moment; keep whichever landed first.
  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, "ePrescription.file": { $exists: false } },
    { $set: { "ePrescription.file": prescription._id } },
    { returnDocument: "after" },
  );
  if (!updated) {
    await Prescription.deleteOne({ _id: prescription._id });
    return (await Appointment.findById(appointment._id).select("ePrescription.file").lean())?.ePrescription?.file ?? null;
  }
  return prescription._id;
};

// ---------- Matching prescribed medicines to pharmacy stock ----------

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const tokensOf = (value) => String(value).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// The word that names the drug or brand: the first word with at least 3 letters.
const keyWord = (name) => tokensOf(name).find((token) => /[a-z]{3,}/.test(token));

// How well a catalogue medicine fits a prescribed name: the share of the prescribed
// words (name, strength, form) found in the medicine's name or brand.
const matchScore = (itemName, medicine) => {
  const wanted = tokensOf(itemName);
  const have = new Set(tokensOf(`${medicine.name} ${medicine.brand}`));
  return wanted.filter((token) => have.has(token)).length / wanted.length;
};

/**
 * Pharmacies (near `coordinates`, when given) that stock the prescribed medicines,
 * best coverage first. Each lists the closest catalogue match for every item it has.
 */
export const findPharmaciesForPrescription = async (items, coordinates) => {
  const area = coordinates ? await findServiceArea(coordinates) : null;
  if (coordinates && !area) return { available: false, pharmacies: [] };

  const candidates = await Promise.all(items.map((item) => {
    const word = keyWord(item.name);
    if (!word) return [];
    const pattern = new RegExp(`\\b${escapeRegex(word)}`, "i");
    return Medicine.find({ isActive: true, stockQuantity: { $gt: 0 }, $or: [{ name: pattern }, { brand: pattern }] })
      .select("name brand price packSize prescriptionRequired stockQuantity pharmacy")
      .limit(300)
      .lean();
  }));

  const pharmacyIds = [...new Set(candidates.flat().map((medicine) => String(medicine.pharmacy)))];
  const pharmacies = await Pharmacy.find({ _id: { $in: pharmacyIds }, isActive: true })
    .select("name address city latitude longitude")
    .lean();
  const nearby = pharmacies.filter((pharmacy) => !area || (
    Number.isFinite(pharmacy.latitude) && distanceInKm(area, pharmacy) <= area.radiusKm
  ));

  const results = nearby.map((pharmacy) => {
    const matches = [];
    const missing = [];
    items.forEach((item, itemIndex) => {
      const best = candidates[itemIndex]
        .filter((medicine) => String(medicine.pharmacy) === String(pharmacy._id))
        .map((medicine) => ({ medicine, score: matchScore(item.name, medicine) }))
        .sort((first, second) => second.score - first.score || first.medicine.price - second.medicine.price)[0];
      if (best) {
        const { pharmacy: _pharmacy, ...medicine } = best.medicine;
        matches.push({ itemIndex, medicine, exact: best.score === 1 });
      } else {
        missing.push(itemIndex);
      }
    });
    return {
      pharmacy: { ...pharmacy, distance: distanceFrom(coordinates, pharmacy) },
      matches,
      missing,
      total: matches.reduce((sum, match) => sum + match.medicine.price, 0),
    };
  });

  results.sort((first, second) =>
    second.matches.length - first.matches.length
    || (first.pharmacy.distance ?? Infinity) - (second.pharmacy.distance ?? Infinity)
    || first.total - second.total);
  return { available: true, pharmacies: results.filter((result) => result.matches.length).slice(0, 10) };
};
