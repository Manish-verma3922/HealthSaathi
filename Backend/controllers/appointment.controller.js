import mongoose from "mongoose";
import { tokenForAppointment } from "../utils/clinicQueue.js";
import Appointment, { OPEN_APPOINTMENT_STATUSES as OPEN_STATUSES } from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import {
  inBackground,
  notifyAppointmentCancelledByPatient,
  notifyAppointmentRequested,
  notifyAppointmentRescheduled,
  notifyInstantRequest,
} from "../utils/notify.js";
import { INSTANT_REPLY_MS, expireInstantRequests, isAvailableNow } from "../utils/instant.js";
import { BOOKING_WINDOW_DAYS, istDateOf, isScheduledSlot, slotsForDate } from "../utils/slots.js";
import { refundIfPaid } from "../utils/payments.js";
import { isValidCheckoutSignature } from "../utils/razorpay.js";
import { getCoordinates } from "../utils/geo.js";
import { ensurePrescriptionFile, findPharmaciesForPrescription } from "../utils/ePrescription.js";
import { resolvePerson } from "../utils/health.js";
import { withMedia } from "../utils/media.js";

// "Asha Verma" or "Asha Verma (for Kamla Verma)" in the doctor's notifications.
const requesterName = (user, person) => (person.member ? `${user.fullName} (for ${person.name})` : user.fullName);
import {
  APPOINTMENT_PAYMENT_WINDOW_MS,
  INSTANT_PAYMENT_WINDOW_MS,
  appointmentCheckout,
  markAppointmentPaid,
  needsOnlinePayment,
  startAppointmentPayment,
} from "../utils/appointmentPayments.js";

const DOCTOR_FIELDS = "name profileImage specialization qualification consultationFee";

const paymentFailed = (res, error) => {
  console.error("Razorpay order creation failed:", error.message);
  return res.status(502).json({ message: "Online payment could not be started. Please try again in a moment." });
};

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
    const { doctorId, scheduledAt, consultationMode, patientNote, memberId } = req.body || {};
    if (!mongoose.isValidObjectId(doctorId)) {
      return res.status(400).json({ message: "A valid doctorId is required." });
    }
    const person = await resolvePerson(req.user, memberId);
    if (person.error) return res.status(person.status).json({ message: person.error });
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

    const mode = consultationMode || "in_person";
    const fee = doctor.consultationFee;
    const payOnline = needsOnlinePayment(mode, fee);
    let appointment;
    try {
      appointment = await Appointment.create({
        patient: req.user._id,
        doctor: doctor._id,
        scheduledAt: date,
        consultationMode: mode,
        patientNote: typeof patientNote === "string" ? patientNote.trim() : "",
        member: person.member?._id ?? null,
        patientName: person.name,
        fee,
        // A paid consultation holds the slot but reaches the doctor only once paid.
        status: payOnline ? "payment_pending" : "requested",
        paymentMethod: payOnline ? "online" : "direct",
        ...(payOnline && { payment: { expiresAt: new Date(Date.now() + APPOINTMENT_PAYMENT_WINDOW_MS) } }),
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ message: "This time slot was just booked by someone else. Please choose another time." });
      }
      throw error;
    }
    if (payOnline) {
      try {
        await startAppointmentPayment(appointment);
      } catch (error) {
        return paymentFailed(res, error);
      }
      return res.status(201).json({
        message: `Pay ₹${fee} to send your request to the doctor. The slot is held for 15 minutes.`,
        appointment,
        checkout: appointmentCheckout(appointment, req.user),
      });
    }
    inBackground(notifyAppointmentRequested(appointment, requesterName(req.user, person)));
    return res.status(201).json({
      message: "Appointment requested. You will see it confirmed once the doctor accepts.",
      appointment,
    });
  } catch (error) {
    return next(error);
  }
};

// "Consult now": an online consultation that starts as soon as the doctor accepts.
export const createInstantAppointment = async (req, res, next) => {
  try {
    const { doctorId, patientNote, memberId } = req.body || {};
    if (!mongoose.isValidObjectId(doctorId)) return res.status(400).json({ message: "A valid doctorId is required." });
    const person = await resolvePerson(req.user, memberId);
    if (person.error) return res.status(person.status).json({ message: person.error });
    await expireInstantRequests();
    const doctor = await DoctorProfile.findOne({ _id: doctorId, isListed: true });
    if (!doctor) return res.status(404).json({ message: "Doctor was not found." });
    if (!isAvailableNow(doctor)) {
      return res.status(409).json({ message: "This doctor is not available right now. Book a slot or choose a doctor who is online." });
    }
    // An earlier "Consult now" whose payment was abandoned is dropped, so the patient can start again.
    await Appointment.updateMany(
      { patient: req.user._id, isInstant: true, status: "payment_pending" },
      { $set: { status: "cancelled", statusReason: "Payment was not completed." } },
    );
    const waiting = await Appointment.findOne({ patient: req.user._id, isInstant: true, status: "requested" }).select("_id").lean();
    if (waiting) {
      return res.status(409).json({ message: "You are already waiting for a doctor. Cancel that request first.", appointmentId: waiting._id });
    }
    const now = new Date();
    const fee = doctor.consultationFee;
    const payOnline = needsOnlinePayment("online", fee);
    const appointment = await Appointment.create({
      patient: req.user._id,
      doctor: doctor._id,
      scheduledAt: now,
      consultationMode: "online",
      isInstant: true,
      // When paying first, the doctor's reply window starts once the payment is done.
      requestExpiresAt: new Date(now.getTime() + (payOnline ? INSTANT_PAYMENT_WINDOW_MS : INSTANT_REPLY_MS)),
      patientNote: typeof patientNote === "string" ? patientNote.trim().slice(0, 1000) : "",
      member: person.member?._id ?? null,
      patientName: person.name,
      fee,
      status: payOnline ? "payment_pending" : "requested",
      paymentMethod: payOnline ? "online" : "direct",
      ...(payOnline && { payment: { expiresAt: new Date(now.getTime() + INSTANT_PAYMENT_WINDOW_MS) } }),
    });
    if (payOnline) {
      try {
        await startAppointmentPayment(appointment);
      } catch (error) {
        return paymentFailed(res, error);
      }
      return res.status(201).json({
        message: `Pay ₹${fee} to send your request to ${doctor.name}.`,
        appointment,
        checkout: appointmentCheckout(appointment, req.user),
      });
    }
    inBackground(notifyInstantRequest(appointment, requesterName(req.user, person)));
    return res.status(201).json({ message: `Request sent to ${doctor.name}. Waiting for the doctor to accept…`, appointment });
  } catch (error) {
    return next(error);
  }
};

export const getMyAppointments = async (req, res, next) => {
  try {
    await expireInstantRequests();
    const appointments = await Appointment.find({ patient: req.user._id })
      .populate("doctor", DOCTOR_FIELDS)
      .sort({ scheduledAt: 1 })
      .limit(100)
      .lean();
    // Retry any prescription PDF that could not be made when the doctor issued it.
    for (const appointment of appointments) {
      if (appointment.ePrescription?.issuedAt && !appointment.ePrescription.file) {
        appointment.ePrescription.file = await ensurePrescriptionFile(appointment._id).catch(() => undefined);
      }
    }
    const withPhotos = appointments.map((appointment) => ({
      ...appointment,
      doctor: withMedia(req, "doctor", "profileImage")(appointment.doctor),
    }));
    return res.json({ count: withPhotos.length, appointments: withPhotos });
  } catch (error) {
    return next(error);
  }
};

export const cancelMyAppointment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.appointmentId)) {
      return res.status(400).json({ message: "Appointment identifier is invalid." });
    }
    const current = await Appointment.findOne({
      _id: req.params.appointmentId,
      patient: req.user._id,
      status: { $in: OPEN_STATUSES },
    }).select("status").lean();
    const appointment = current && await Appointment.findOneAndUpdate(
      { _id: current._id, status: current.status },
      { $set: { status: "cancelled" } },
      { returnDocument: "after" },
    ).populate("doctor", DOCTOR_FIELDS);
    if (!appointment) {
      return res.status(409).json({ message: "Only your own upcoming appointments can be cancelled." });
    }
    await refundIfPaid(appointment);
    // The doctor never saw a request that was still waiting for payment.
    if (current.status !== "payment_pending") inBackground(notifyAppointmentCancelledByPatient(appointment, req.user.fullName));
    return res.json({
      message: appointment.paymentStatus === "unpaid" ? "Appointment cancelled." : "Appointment cancelled. Your refund has been started.",
      appointment,
    });
  } catch (error) {
    return next(error);
  }
};

// Re-open checkout for a consultation whose fee was not paid yet.
export const resumeAppointmentPayment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.appointmentId)) {
      return res.status(400).json({ message: "Appointment identifier is invalid." });
    }
    const appointment = await Appointment.findOne({
      _id: req.params.appointmentId,
      patient: req.user._id,
      status: "payment_pending",
      "payment.expiresAt": { $gt: new Date() },
    });
    if (!appointment?.payment?.razorpayOrderId) {
      return res.status(409).json({ message: "This appointment is no longer waiting for payment. Please book again." });
    }
    return res.json({ checkout: appointmentCheckout(appointment, req.user) });
  } catch (error) {
    return next(error);
  }
};

// Checkout success: verify Razorpay's signature, then send the request to the doctor.
export const verifyAppointmentPayment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.appointmentId)) {
      return res.status(400).json({ message: "Appointment identifier is invalid." });
    }
    const { razorpayOrderId, razorpayPaymentId, signature } = req.body || {};
    const appointment = await Appointment.findOne({ _id: req.params.appointmentId, patient: req.user._id })
      .select("paymentMethod payment")
      .lean();
    if (!appointment || appointment.paymentMethod !== "online") {
      return res.status(404).json({ message: "Online consultation was not found." });
    }
    if (appointment.payment?.razorpayOrderId !== razorpayOrderId || !razorpayPaymentId
      || !isValidCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature })) {
      return res.status(400).json({ message: "Payment could not be verified. If money was deducted it will be refunded automatically." });
    }
    await markAppointmentPaid(razorpayOrderId, razorpayPaymentId);
    const updated = await Appointment.findById(appointment._id).populate("doctor", DOCTOR_FIELDS).lean();
    if (updated.status === "cancelled") {
      return res.status(409).json({
        message: updated.statusReason?.includes("refunded")
          ? updated.statusReason
          : "This appointment had already expired, so your payment is being refunded. Please book again.",
        appointment: updated,
      });
    }
    return res.json({
      message: updated.isInstant
        ? "Payment received. Waiting for the doctor to accept…"
        : "Payment received. Your request has been sent to the doctor.",
      appointment: updated,
    });
  } catch (error) {
    return next(error);
  }
};

// Pharmacies near the patient that stock the medicines from a doctor's e-prescription,
// so the patient can order them in one go. Query: ?latitude=&longitude= (optional).
export const getPrescriptionPharmacies = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.appointmentId)) {
      return res.status(400).json({ message: "Appointment identifier is invalid." });
    }
    const coordinates = getCoordinates(req.query);
    if (coordinates === false) return res.status(400).json({ message: "Provide valid latitude and longitude coordinates." });
    const appointment = await Appointment.findOne({ _id: req.params.appointmentId, patient: req.user._id })
      .populate("doctor", "name specialization")
      .lean();
    if (!appointment?.ePrescription?.items?.length) {
      return res.status(404).json({ message: "This consultation has no prescribed medicines." });
    }
    const file = appointment.ePrescription.file ?? await ensurePrescriptionFile(appointment._id);
    const { available, pharmacies } = await findPharmaciesForPrescription(appointment.ePrescription.items, coordinates);
    return res.json({
      appointment: {
        _id: appointment._id,
        doctor: appointment.doctor,
        completedAt: appointment.completedAt,
        ePrescription: { ...appointment.ePrescription, file },
      },
      available,
      pharmacies,
    });
  } catch (error) {
    return next(error);
  }
};

export const MAX_RESCHEDULES = 2;
// Moving a visit needs at least this much notice.
const RESCHEDULE_NOTICE_MS = 60 * 60 * 1000;

// Moves an upcoming booked appointment to another free slot. Body: { scheduledAt }.
// A confirmed appointment goes back to "requested" so the doctor confirms the new time.
export const rescheduleMyAppointment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.appointmentId)) {
      return res.status(400).json({ message: "Appointment identifier is invalid." });
    }
    const appointment = await Appointment.findOne({ _id: req.params.appointmentId, patient: req.user._id });
    if (!appointment || !["requested", "confirmed"].includes(appointment.status) || appointment.isInstant) {
      return res.status(409).json({ message: "Only upcoming booked appointments can be moved." });
    }
    if (appointment.scheduledAt.getTime() - Date.now() < RESCHEDULE_NOTICE_MS) {
      return res.status(409).json({ message: "Appointments can be moved up to 1 hour before the visit. Please cancel instead." });
    }
    if ((appointment.rescheduleCount ?? 0) >= MAX_RESCHEDULES) {
      return res.status(409).json({ message: `An appointment can be moved ${MAX_RESCHEDULES} times. Please cancel and book again.` });
    }
    const date = new Date(req.body?.scheduledAt);
    if (!req.body?.scheduledAt || Number.isNaN(date.getTime()) || date <= new Date()) {
      return res.status(400).json({ message: "Choose a valid new time in the future." });
    }
    if (date.getTime() === appointment.scheduledAt.getTime()) {
      return res.status(400).json({ message: "Choose a different time from the current one." });
    }
    const doctor = await DoctorProfile.findOne({ _id: appointment.doctor, isListed: true }).select("availability name").lean();
    if (!doctor || !isScheduledSlot(doctor.availability, date)) {
      return res.status(400).json({ message: "Choose one of the doctor’s available time slots." });
    }
    if (date.getTime() > Date.now() + BOOKING_WINDOW_DAYS * 24 * 60 * 60 * 1000) {
      return res.status(400).json({ message: `Appointments can be booked up to ${BOOKING_WINDOW_DAYS} days ahead.` });
    }
    const previousTime = appointment.scheduledAt;
    appointment.scheduledAt = date;
    appointment.status = "requested";
    appointment.rescheduleCount = (appointment.rescheduleCount ?? 0) + 1;
    appointment.respondedAt = undefined;
    appointment.reminders = undefined;
    try {
      await appointment.save();
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ message: "That time was just booked by someone else. Please choose another slot." });
      }
      throw error;
    }
    inBackground(notifyAppointmentRescheduled(appointment, req.user.fullName, previousTime));
    const updated = await Appointment.findById(appointment._id).populate("doctor", DOCTOR_FIELDS).lean();
    return res.json({ message: "Appointment moved. The doctor will confirm the new time.", appointment: updated });
  } catch (error) {
    return next(error);
  }
};

// GET /api/appointments/:appointmentId/queue → the clinic token for an in-person visit.
export const getMyQueueToken = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.appointmentId)) return res.status(400).json({ message: "Appointment identifier is invalid." });
    const appointment = await Appointment.findOne({ _id: req.params.appointmentId, patient: req.user._id }).select("doctor scheduledAt status consultationMode").lean();
    if (!appointment) return res.status(404).json({ message: "Appointment was not found." });
    if (appointment.consultationMode === "online" || !["confirmed", "completed"].includes(appointment.status)) {
      return res.json({ queue: null });
    }
    return res.json({ queue: await tokenForAppointment(appointment) });
  } catch (error) {
    return next(error);
  }
};
