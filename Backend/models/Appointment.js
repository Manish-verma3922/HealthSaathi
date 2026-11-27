import mongoose from "mongoose";
import { PAYMENT_STATUSES } from "./Order.js";

// Statuses that hold the doctor's slot. An online consultation waits in payment_pending
// (hidden from the doctor) until the patient pays.
export const OPEN_APPOINTMENT_STATUSES = ["payment_pending", "requested", "confirmed"];

// One medicine line of a doctor's e-prescription.
const prescriptionItem = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  dosage: { type: String, default: "", trim: true, maxlength: 60 },
  frequency: { type: String, default: "", trim: true, maxlength: 60 },
  durationDays: { type: Number, min: 1, max: 365 },
  instructions: { type: String, default: "", trim: true, maxlength: 200 },
}, { _id: false });

const schema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "DoctorProfile", required: true, index: true },
    scheduledAt: { type: Date, required: true },
    consultationMode: { type: String, enum: ["in_person", "online"], default: "in_person" },
    // "Consult now" requests start immediately; the doctor must accept before requestExpiresAt.
    isInstant: { type: Boolean, default: false },
    requestExpiresAt: Date,
    patientNote: { type: String, default: "", trim: true, maxlength: 1000 },
    // Booked for a family member of the account holder (empty = the account holder).
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    // Who the consultation is for, as named when booked (kept if the member is removed later).
    patientName: { type: String, trim: true, maxlength: 120, default: "" },
    status: {
      type: String,
      enum: ["payment_pending", "requested", "confirmed", "rejected", "cancelled", "completed"],
      default: "requested",
    },
    // Shown to the patient when the doctor rejects or cancels.
    statusReason: { type: String, default: "", trim: true, maxlength: 300 },
    // Advice the doctor shares with the patient when completing the consultation.
    doctorNote: { type: String, default: "", trim: true, maxlength: 2000 },
    respondedAt: Date,
    // First time either side opened the consultation room.
    consultationStartedAt: Date,
    // The current or last audio/video call. Only one call at a time per appointment.
    call: {
      callId: String,
      kind: { type: String, enum: ["audio", "video"] },
      status: { type: String, enum: ["ringing", "active", "ended"] },
      startedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      startedAt: Date,
      answeredAt: Date,
      endedAt: Date,
    },
    completedAt: Date,
    // When reminders went out (a day before, and shortly before the visit).
    reminders: { dayBefore: Date, soon: Date },
    // How often the patient moved this booking (limited, see appointment.controller.js).
    rescheduleCount: { type: Number, min: 0, default: 0 },
    // The doctor's fee when this was booked.
    fee: { type: Number, min: 0, default: 0 },
    // "online": paid through Razorpay before the doctor sees the request.
    // "direct": paid to the doctor outside the app (at the clinic, or when online payment is off).
    paymentMethod: { type: String, enum: ["online", "direct"], default: "direct" },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "unpaid" },
    payment: {
      razorpayOrderId: { type: String, index: true, sparse: true },
      razorpayPaymentId: String,
      refundId: String,
      paidAt: Date,
      expiresAt: Date,
    },
    // Written by the doctor when completing the consultation. The PDF copy is a
    // Prescription document, so the patient can use it to order medicines.
    ePrescription: {
      diagnosis: { type: String, trim: true, maxlength: 300 },
      items: { type: [prescriptionItem], default: undefined },
      followUpOn: Date,
      issuedAt: Date,
      file: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription" },
    },
  },
  { timestamps: true },
);

// One open booking per doctor per slot, even when two patients book at the same instant.
schema.index(
  { doctor: 1, scheduledAt: 1 },
  { unique: true, partialFilterExpression: { status: { $in: OPEN_APPOINTMENT_STATUSES } } },
);

export default mongoose.model("Appointment", schema);
