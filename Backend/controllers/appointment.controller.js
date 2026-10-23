import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";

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
    const slotTaken = await Appointment.exists({
      doctor: doctor._id,
      scheduledAt: date,
      status: { $in: ["requested", "confirmed"] },
    });
    if (slotTaken) {
      return res.status(409).json({ message: "This time slot is already requested. Please choose another time." });
    }

    const appointment = await Appointment.create({
      patient: req.user._id,
      doctor: doctor._id,
      scheduledAt: date,
      consultationMode: consultationMode || "in_person",
      patientNote: typeof patientNote === "string" ? patientNote.trim() : "",
    });
    return res.status(201).json({
      message: "Appointment request submitted. The doctor has not confirmed it yet.",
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
    return res.json({ message: "Appointment cancelled.", appointment });
  } catch (error) {
    return next(error);
  }
};
