import mongoose from "mongoose";
import { currentToken, queueFor, setCurrentToken } from "../utils/clinicQueue.js";
import { istParts } from "../utils/istTime.js";
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import { normaliseAvailability } from "../utils/slots.js";
import { inBackground, notifyAppointmentUpdate } from "../utils/notify.js";
import { expireInstantRequests, isAvailableNow } from "../utils/instant.js";
import { refundIfPaid } from "../utils/payments.js";
import { ensurePrescriptionFile, readPrescriptionInput } from "../utils/ePrescription.js";
import { healthSnapshot } from "../utils/health.js";

const PATIENT_FIELDS = "fullName mobile profileImage";

// Loads the doctor profile of the signed-in doctor account.
export const loadMyDoctorProfile = async (req, res, next) => {
  try {
    const doctor = await DoctorProfile.findOne({ user: req.user._id });
    if (!doctor) return res.status(404).json({ message: "No doctor profile is linked to this account." });
    req.doctor = doctor;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const getMyAvailability = (req, res) =>
  res.json({
    isListed: req.doctor.isListed,
    availability: req.doctor.availability,
    instantAvailable: req.doctor.instantAvailable,
    isAvailableNow: isAvailableNow(req.doctor),
  });

// Turns "Consult now" on or off. While on, the open dashboard keeps the doctor marked online.
export const setInstantAvailability = async (req, res, next) => {
  try {
    if (typeof req.body?.isAvailable !== "boolean") return res.status(400).json({ message: "isAvailable must be true or false." });
    if (req.body.isAvailable && !req.doctor.isListed) {
      return res.status(403).json({ message: "Your profile must be verified before patients can consult you." });
    }
    req.doctor.instantAvailable = req.body.isAvailable;
    req.doctor.instantSeenAt = new Date();
    await req.doctor.save();
    return res.json({
      message: req.body.isAvailable ? "You are online. Patients can consult you now." : "You are offline for instant consultations.",
      instantAvailable: req.doctor.instantAvailable,
    });
  } catch (error) {
    return next(error);
  }
};

export const setMyAvailability = async (req, res, next) => {
  try {
    const { availability, error } = normaliseAvailability(req.body || {});
    if (error) return res.status(400).json({ message: error });
    req.doctor.availability = availability;
    await req.doctor.save();
    return res.json({ message: "Consulting hours saved.", availability: req.doctor.availability });
  } catch (error) {
    return next(error);
  }
};

export const getDoctorAppointments = async (req, res, next) => {
  try {
    // The dashboard polls this, so it doubles as the "still online" check-in.
    if (req.doctor.instantAvailable) {
      await DoctorProfile.updateOne({ _id: req.doctor._id }, { $set: { instantSeenAt: new Date() } });
    }
    await expireInstantRequests();
    // Online consultations still waiting for the patient's payment are not shown to the doctor.
    const filter = { doctor: req.doctor._id, status: { $ne: "payment_pending" } };
    if (typeof req.query.status === "string" && req.query.status) {
      filter.status = { $in: req.query.status.split(",").filter((status) => status !== "payment_pending") };
    }
    const from = req.query.from ? new Date(req.query.from) : null;
    const to = req.query.to ? new Date(req.query.to) : null;
    if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) {
      return res.status(400).json({ message: "from and to must be valid dates." });
    }
    if (from || to) filter.scheduledAt = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
    const appointments = await Appointment.find(filter)
      .populate("patient", PATIENT_FIELDS)
      .sort({ scheduledAt: 1 })
      .limit(300)
      .lean();
    // Allergies and conditions for upcoming visits, so the doctor can prepare.
    await Promise.all(appointments
      .filter((appointment) => ["requested", "confirmed"].includes(appointment.status))
      .map(async (appointment) => {
        appointment.patientHealth = await healthSnapshot({ patient: appointment.patient?._id, member: appointment.member });
      }));
    return res.json({ count: appointments.length, appointments });
  } catch (error) {
    return next(error);
  }
};

const readReason = (body) => (typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) : "");

// Moves one of this doctor's appointments from one of `from` statuses; responds with 409 if it cannot.
const transition = async (req, res, from, update, extraFilter = {}) => {
  if (!mongoose.isValidObjectId(req.params.appointmentId)) {
    res.status(400).json({ message: "Appointment identifier is invalid." });
    return null;
  }
  const appointment = await Appointment.findOneAndUpdate(
    { _id: req.params.appointmentId, doctor: req.doctor._id, status: { $in: from }, ...extraFilter },
    { $set: update },
    { returnDocument: "after" },
  ).populate("patient", PATIENT_FIELDS);
  if (!appointment) {
    res.status(409).json({ message: `Only ${from.join(" or ")} appointments can be updated this way.` });
    return null;
  }
  return appointment;
};

export const confirmAppointment = async (req, res, next) => {
  try {
    const now = new Date();
    // Booked slots must still be in the future; instant requests must still be within their reply window.
    const appointment = await transition(req, res, ["requested"], { status: "confirmed", respondedAt: now }, {
      $or: [{ isInstant: { $ne: true }, scheduledAt: { $gt: now } }, { isInstant: true, requestExpiresAt: { $gt: now } }],
    });
    if (appointment) inBackground(notifyAppointmentUpdate(appointment, req.doctor.name));
    if (appointment) return res.json({ message: "Appointment confirmed.", appointment });
    return undefined;
  } catch (error) {
    return next(error);
  }
};

export const rejectAppointment = async (req, res, next) => {
  try {
    const appointment = await transition(req, res, ["requested"], {
      status: "rejected",
      statusReason: readReason(req.body) || "The doctor is unavailable at this time.",
      respondedAt: new Date(),
    });
    if (appointment) await refundIfPaid(appointment);
    if (appointment) inBackground(notifyAppointmentUpdate(appointment, req.doctor.name));
    if (appointment) return res.json({ message: "Appointment declined. The patient can book another slot.", appointment });
    return undefined;
  } catch (error) {
    return next(error);
  }
};

export const cancelConfirmedAppointment = async (req, res, next) => {
  try {
    const reason = readReason(req.body);
    if (!reason) return res.status(400).json({ message: "Tell the patient why the appointment is cancelled." });
    const appointment = await transition(req, res, ["confirmed"], { status: "cancelled", statusReason: reason });
    if (appointment) await refundIfPaid(appointment);
    if (appointment) inBackground(notifyAppointmentUpdate(appointment, req.doctor.name));
    if (appointment) return res.json({ message: "Appointment cancelled.", appointment });
    return undefined;
  } catch (error) {
    return next(error);
  }
};

// Body: { note, prescription?: { diagnosis, items: [{ name, dosage, frequency, durationDays, instructions }], followUpOn } }
export const completeAppointment = async (req, res, next) => {
  try {
    const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 2000) : "";
    const { prescription, error } = readPrescriptionInput(req.body?.prescription);
    if (error) return res.status(400).json({ message: error });
    const now = new Date();
    const appointment = await transition(req, res, ["confirmed"], {
      status: "completed",
      doctorNote: note,
      completedAt: now,
      ...(prescription && { ePrescription: { ...prescription, issuedAt: now } }),
    }, { $or: [{ scheduledAt: { $lte: now } }, { consultationStartedAt: { $exists: true } }] });
    if (!appointment) return undefined;
    if (prescription) {
      // The PDF is made now; if that fails, the patient's next visit to My Appointments retries it.
      try {
        appointment.ePrescription.file = await ensurePrescriptionFile(appointment._id);
      } catch (pdfError) {
        console.error(`Prescription PDF failed for appointment ${appointment._id}:`, pdfError.message);
      }
    }
    inBackground(notifyAppointmentUpdate(appointment, req.doctor.name));
    return res.json({
      message: prescription ? "Consultation completed and prescription sent to the patient." : "Consultation marked as completed.",
      appointment,
    });
  } catch (error) {
    return next(error);
  }
};

// ---------- Clinic token queue (today's in-person visits) ----------

export const getMyQueue = async (req, res, next) => {
  try {
    const tokens = await queueFor(req.doctor._id);
    return res.json({ date: istParts().date, current: currentToken(req.doctor), tokens });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/doctor/queue { action: "next" | "previous" | "set", token }
export const moveMyQueue = async (req, res, next) => {
  try {
    const { action, token } = req.body || {};
    const now = currentToken(req.doctor);
    let target;
    if (action === "next") target = now + 1;
    else if (action === "previous") target = now - 1;
    else if (action === "set" && Number.isInteger(token) && token >= 0) target = token;
    else return res.status(400).json({ message: "Choose next, previous, or a token number." });
    const result = await setCurrentToken(req.doctor, target);
    return res.json({ message: result.current ? `Now serving token ${result.current}.` : "Queue reset.", ...result });
  } catch (error) {
    return next(error);
  }
};
