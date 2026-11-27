import mongoose from "mongoose";
import { AMBULANCE_TYPES } from "./AmbulanceVehicle.js";

// searching → accepted (an ambulance took it) → arrived (at pickup) → on_trip (pickup code checked) → completed.
// While searching, the request is offered to one nearest ambulance at a time; if nobody accepts
// in time it ends as no_ambulance and the patient is told to call 108 / 112.
export const BOOKING_STATUSES = ["searching", "accepted", "arrived", "on_trip", "completed", "cancelled", "no_ambulance"];
export const ACTIVE_STATUSES = ["searching", "accepted", "arrived", "on_trip"];
export const CREW_STATUSES = ["accepted", "arrived", "on_trip"];

const place = {
  latitude: { type: Number, min: -90, max: 90 },
  longitude: { type: Number, min: -180, max: 180 },
  address: { type: String, trim: true, maxlength: 300 },
};

const schema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    patientName: { type: String, required: true, trim: true, maxlength: 120 },
    // Who the crew calls; may differ from the account holder's number.
    contactMobile: { type: String, required: true, trim: true, match: /^[6-9]\d{9}$/ },
    isEmergency: { type: Boolean, default: false },
    // "any" is used by SOS: the nearest ambulance of any type.
    ambulanceType: { type: String, enum: [...AMBULANCE_TYPES, "any"], required: true },
    pickup: { ...place, latitude: { ...place.latitude, required: true }, longitude: { ...place.longitude, required: true } },
    destination: { ...place, name: { type: String, trim: true, maxlength: 160 } },
    note: { type: String, trim: true, maxlength: 300, default: "" },
    status: { type: String, enum: BOOKING_STATUSES, default: "searching", index: true },

    // The ambulance the request is offered to right now, and until when.
    offeredVehicle: { type: mongoose.Schema.Types.ObjectId, ref: "AmbulanceVehicle", default: null, index: true },
    offerExpiresAt: Date,
    declinedVehicles: [{ type: mongoose.Schema.Types.ObjectId, ref: "AmbulanceVehicle" }],
    searchStartedAt: { type: Date, default: Date.now },

    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: "AmbulanceVehicle", default: null, index: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    // Copied at acceptance so the patient and family see exactly who is coming, even if the vehicle changes later.
    crew: {
      vehicleNumber: String,
      type: { type: String },
      driverName: String,
      driverMobile: String,
      attendantName: String,
      providerName: String,
    },

    // Fixed, platform-set fare shown before booking; the crew cannot raise it.
    fare: {
      baseFare: Number,
      perKm: Number,
      distanceKm: Number,
      estimate: Number,
      final: Number,
    },

    // The patient reads this code to the crew; the trip can start only with it (right patient, right ambulance).
    pickupCode: { type: String, select: false },
    // Anyone with this link can follow the trip (no sign-in). Revocable; stops working after the trip.
    shareToken: { type: String, select: false, index: { unique: true, sparse: true } },
    shareExpiresAt: Date,

    // Health details the patient agreed to share with the crew of this trip only.
    medicalInfo: {
      consent: { type: Boolean, default: false },
      bloodGroup: String,
      allergies: [String],
      chronicConditions: [String],
      currentMedications: [String],
    },

    safetyAlerts: [{
      _id: false,
      at: { type: Date, default: Date.now },
      byRole: { type: String, enum: ["patient", "crew", "family"] },
      message: { type: String, trim: true, maxlength: 300 },
      latitude: Number,
      longitude: Number,
      resolvedAt: Date,
    }],
    statusHistory: [{
      _id: false,
      status: { type: String, enum: BOOKING_STATUSES },
      at: { type: Date, default: Date.now },
    }],
    acceptedAt: Date,
    arrivedAt: Date,
    startedAt: Date,
    completedAt: Date,
    cancelledAt: Date,
    cancelledBy: { type: String, enum: ["patient", "crew", "admin", "system"] },
    cancelReason: { type: String, trim: true, maxlength: 300 },
    rating: { type: Number, min: 1, max: 5 },
    paymentMethod: { type: String, enum: ["cod", "online"], default: "cod" },
    paymentStatus: { type: String, enum: ["unpaid", "paid"], default: "unpaid" },
    payment: {
      razorpayOrderId: { type: String, index: true, sparse: true },
      razorpayPaymentId: String,
      paidAt: Date,
      cashCollectedAt: Date,
    },
  },
  { timestamps: true },
);

export default mongoose.model("AmbulanceBooking", schema);
