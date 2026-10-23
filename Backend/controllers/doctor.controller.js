import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import { normaliseAvailability } from "../utils/slots.js";
import { inBackground, notifyAppointmentUpdate } from "../utils/notify.js";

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
  res.json({ isListed: req.doctor.isListed, availability: req.doctor.availability });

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
    const filter = { doctor: req.doctor._id };
    if (typeof req.query.status === "string" && req.query.status) filter.status = { $in: req.query.status.split(",") };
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
    const appointment = await transition(req, res, ["requested"], { status: "confirmed", respondedAt: new Date() }, {
      scheduledAt: { $gt: new Date() },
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
    if (appointment) inBackground(notifyAppointmentUpdate(appointment, req.doctor.name));
    if (appointment) return res.json({ message: "Appointment cancelled.", appointment });
    return undefined;
  } catch (error) {
    return next(error);
  }
};

export const completeAppointment = async (req, res, next) => {
  try {
    const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 2000) : "";
    const appointment = await transition(req, res, ["confirmed"], {
      status: "completed",
      doctorNote: note,
      completedAt: new Date(),
    }, { scheduledAt: { $lte: new Date() } });
    if (appointment) inBackground(notifyAppointmentUpdate(appointment, req.doctor.name));
    if (appointment) return res.json({ message: "Consultation marked as completed.", appointment });
    return undefined;
  } catch (error) {
    return next(error);
  }
};
