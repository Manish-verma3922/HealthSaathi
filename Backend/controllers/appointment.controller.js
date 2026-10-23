import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import { inBackground, notifyAppointmentCancelledByPatient, notifyAppointmentRequested } from "../utils/notify.js";
import { BOOKING_WINDOW_DAYS, istDateOf, isScheduledSlot, slotsForDate } from "../utils/slots.js";

const OPEN_STATUSES = ["requested", "confirmed"];

// Free slot starts for one listed doctor on an IST date ("YYYY-MM-DD").
export const getDoctorSlots = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.doctorId)) {
      return res.status(400).json({ message: "Doctor identifier is invalid." });
    }
    const doctor = await DoctorProfile.findOne({ _id: req.params.doctorId, isListed: true }).select("availability").lean();
    if (!doctor) return res.status(404).json({ message: "Doctor was not found." });
    const date = typeof req.query.date === "string" ? req.query.date : istDateOf(new Date());
    const all = slotsForDate(doctor.availability, date);
    if (!doctor.availability?.weekly?.length) {
      return res.json({ date, hasSchedule: false, slots: [] });
    }
    const now = Date.now();
    const latest = now + BOOKING_WINDOW_DAYS * 24 * 60 * 60 * 1000;
    const booked = await Appointment.find({
      doctor: doctor._id,
      status: { $in: OPEN_STATUSES },
      scheduledAt: { $in: all },
    }).select("scheduledAt").lean();
    const taken = new Set(booked.map((item) => item.scheduledAt.getTime()));
    const slots = all
      .filter((slot) => slot.getTime() > now + 15 * 60 * 1000 && slot.getTime() <= latest)
      .map((slot) => ({ startsAt: slot.toISOString(), isAvailable: !taken.has(slot.getTime()) }));
    return res.json({ date, hasSchedule: true, slotMinutes: doctor.availability.slotMinutes, slots });
  } catch (error) {
    return next(error);
  }
};

export const createAppointment = async (req, res, next) => {
  try {
    const { doctorId, scheduledAt, consultationMode, patientNote } = req.body || {};
    if (!mongoose.isValidObjectId(doctorId)) {
      return res.status(400).json({ message: "A valid doctorId is required." });
    }
    const date = new Date(scheduledAt);
    if (!scheduledAt || Number.isNaN(date.getTime()) || date <= new Date()) {
      return res.status(400).json({ message: "Choose a valid appointment time in the future." });
    }
    if (consultationMode !== undefined && !["in_person", "online"].includes(consultationMode)) {
      return res.status(400).json({ message: "consultationMode must be in_person or online." });
    }
    const doctor = await DoctorProfile.findOne({ _id: doctorId, isListed: true });
    if (!doctor) return res.status(404).json({ message: "Doctor was not found." });
    if (!doctor.availability?.weekly?.length) {
      return res.status(409).json({ message: "This doctor is not taking online bookings yet." });
    }
    if (!isScheduledSlot(doctor.availability, date)) {
      return res.status(400).json({ message: "Choose one of the doctor’s available time slots." });
    }
    if (date.getTime() > Date.now() + BOOKING_WINDOW_DAYS * 24 * 60 * 60 * 1000) {
      return res.status(400).json({ message: `Appointments can be booked up to ${BOOKING_WINDOW_DAYS} days ahead.` });
    }
    const slotTaken = await Appointment.exists({
      doctor: doctor._id,
      scheduledAt: date,
      status: { $in: OPEN_STATUSES },
    });
    if (slotTaken) {
      return res.status(409).json({ message: "This time slot is already requested. Please choose another time." });
    }

    let appointment;
    try {
      appointment = await Appointment.create({
        patient: req.user._id,
        doctor: doctor._id,
        scheduledAt: date,
        consultationMode: consultationMode || "in_person",
        patientNote: typeof patientNote === "string" ? patientNote.trim() : "",
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ message: "This time slot was just booked by someone else. Please choose another time." });
      }
      throw error;
    }
    inBackground(notifyAppointmentRequested(appointment, req.user.fullName));
    return res.status(201).json({
      message: "Appointment requested. You will see it confirmed once the doctor accepts.",
      appointment,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patient: req.user._id })
      .populate("doctor", "name profileImage specialization qualification consultationFee")
      .sort({ scheduledAt: 1 })
      .limit(100)
      .lean();
    return res.json({ count: appointments.length, appointments });
  } catch (error) {
    return next(error);
  }
};

export const cancelMyAppointment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.appointmentId)) {
      return res.status(400).json({ message: "Appointment identifier is invalid." });
    }
    const appointment = await Appointment.findOneAndUpdate(
      {
        _id: req.params.appointmentId,
        patient: req.user._id,
        status: { $in: ["requested", "confirmed"] },
      },
      { $set: { status: "cancelled" } },
      { returnDocument: "after" },
    ).populate("doctor", "name profileImage specialization qualification consultationFee");
    if (!appointment) {
      return res.status(409).json({ message: "Only your own upcoming appointments can be cancelled." });
    }
    inBackground(notifyAppointmentCancelledByPatient(appointment, req.user.fullName));
    return res.json({ message: "Appointment cancelled.", appointment });
  } catch (error) {
    return next(error);
  }
};
