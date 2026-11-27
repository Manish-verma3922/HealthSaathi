import { randomBytes, randomInt } from "node:crypto";
import mongoose from "mongoose";
import AmbulanceBooking, { ACTIVE_STATUSES } from "../models/AmbulanceBooking.js";
import { AMBULANCE_TYPES } from "../models/AmbulanceVehicle.js";
import FamilyMember from "../models/FamilyMember.js";
import PatientProfile from "../models/PatientProfile.js";
import { getCoordinates } from "../utils/geo.js";
import { inBackground, notify } from "../utils/notify.js";
import { createPaymentOrder, isOnlinePaymentEnabled, isValidCheckoutSignature, publicKeyId } from "../utils/razorpay.js";
import {
  OFFER_SECONDS,
  announceChange,
  buildAmbulanceTracking,
  estimateFare,
  fareTable,
  markAmbulancePaid,
  nearbyHospitals,
  notifyAdminsOfSafety,
  offerToNearest,
} from "../utils/ambulance.js";

const MOBILE = /^[6-9]\d{9}$/;
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const newShareToken = () => randomBytes(24).toString("hex");

const readPlace = (value, { required }) => {
  if (!value || typeof value !== "object") return required ? { error: true } : { place: null };
  const coordinates = getCoordinates(value);
  if (coordinates === false || (required && !coordinates)) return { error: true };
  const place = { ...(coordinates || {}), address: text(value.address, 300) };
  if (value.name !== undefined) place.name = text(value.name, 160);
  if (!coordinates && !place.name && !place.address) return { place: null };
  return { place };
};

const findMine = async (req, res, extraFields = "") => {
  if (!mongoose.isValidObjectId(req.params.bookingId)) {
    res.status(400).json({ message: "Booking identifier is invalid." });
    return null;
  }
  const booking = await AmbulanceBooking.findOne({ _id: req.params.bookingId, patient: req.user._id }).select(extraFields);
  if (!booking) res.status(404).json({ message: "Ambulance booking was not found." });
  return booking;
};

const shareUrlPath = (token) => (token ? `/track/ambulance/${token}` : null);

const forPatient = async (booking) => {
  const tracking = await buildAmbulanceTracking(booking, { audience: "patient" });
  const shareActive = Boolean(booking.shareToken && (!booking.shareExpiresAt || booking.shareExpiresAt > new Date()));
  return {
    _id: booking._id,
    patientName: booking.patientName,
    contactMobile: booking.contactMobile,
    note: booking.note,
    status: booking.status,
    isEmergency: booking.isEmergency,
    ambulanceType: booking.ambulanceType,
    fare: booking.fare,
    pickupCode: ACTIVE_STATUSES.includes(booking.status) ? booking.pickupCode : undefined,
    sharePath: shareActive ? shareUrlPath(booking.shareToken) : null,
    medicalInfoShared: Boolean(booking.medicalInfo?.consent),
    offerExpiresAt: booking.status === "searching" ? booking.offerExpiresAt ?? null : null,
    isOffered: booking.status === "searching" && Boolean(booking.offeredVehicle),
    cancelReason: booking.cancelReason,
    cancelledBy: booking.cancelledBy,
    rating: booking.rating,
    paymentMethod: booking.paymentMethod,
    paymentStatus: booking.paymentStatus,
    canPayOnline: booking.status === "completed" && booking.paymentStatus === "unpaid" && booking.fare?.final > 0 && isOnlinePaymentEnabled(),
    createdAt: booking.createdAt,
    completedAt: booking.completedAt,
    tracking,
  };
};

export const getAmbulanceInfo = (_req, res) =>
  res.json({ fares: fareTable(), offerSeconds: OFFER_SECONDS(), emergencyNumbers: { ambulance: "108", emergency: "112" } });

// Hospitals near a point (OpenStreetMap), emergency departments first.
export const getNearbyHospitals = async (req, res, next) => {
  try {
    const point = getCoordinates(req.query);
    if (!point) return res.status(400).json({ message: "Provide valid latitude and longitude coordinates." });
    const radius = Math.min(25, Math.max(2, Number(req.query.radiusKm) || 10));
    return res.json({ hospitals: await nearbyHospitals(point, radius) });
  } catch (error) {
    return next(error);
  }
};

export const getEstimate = async (req, res, next) => {
  try {
    const type = AMBULANCE_TYPES.includes(req.body?.ambulanceType) ? req.body.ambulanceType : "bls";
    const pickup = readPlace(req.body?.pickup, { required: true });
    const destination = readPlace(req.body?.destination, { required: false });
    if (pickup.error || destination.error) return res.status(400).json({ message: "Choose a valid pickup point." });
    return res.json({ fare: await estimateFare(type, pickup.place, destination.place) });
  } catch (error) {
    return next(error);
  }
};

// Books an ambulance (or sends an SOS: nearest ambulance of any type, from where the patient is).
export const createBooking = async (req, res, next) => {
  try {
    const body = req.body || {};
    const isEmergency = body.isEmergency === true;
    const ambulanceType = isEmergency && !AMBULANCE_TYPES.includes(body.ambulanceType)
      ? "any"
      : body.ambulanceType;
    if (![...AMBULANCE_TYPES, "any"].includes(ambulanceType)) return res.status(400).json({ message: "Choose the type of ambulance you need." });
    const pickup = readPlace(body.pickup, { required: true });
    if (pickup.error) return res.status(400).json({ message: "Share your location or pick the pickup point on the map." });
    const destination = readPlace(body.destination, { required: false });
    if (destination.error) return res.status(400).json({ message: "The destination is invalid." });
    if (!isEmergency && !destination.place) return res.status(400).json({ message: "Choose the hospital or place to go to." });
    const contactMobile = text(body.contactMobile, 15) || req.user.mobile?.replace(/^\+91/, "");
    if (!MOBILE.test(contactMobile)) return res.status(400).json({ message: "Enter a 10-digit mobile number the crew can call." });

    // One live request at a time, so a double tap in panic cannot send two ambulances.
    const existing = await AmbulanceBooking.findOne({ patient: req.user._id, status: { $in: ACTIVE_STATUSES } }).select("_id");
    if (existing) {
      return res.status(409).json({ message: "You already have an ambulance request in progress.", bookingId: existing._id });
    }

    let member = null;
    if (body.memberId) {
      if (!mongoose.isValidObjectId(body.memberId)) return res.status(400).json({ message: "Family member is invalid." });
      member = await FamilyMember.findOne({ _id: body.memberId, owner: req.user._id }).lean();
      if (!member) return res.status(404).json({ message: "Family member was not found." });
    }

    // Health details go to the crew only when the patient says so.
    let medicalInfo = { consent: false };
    if (body.shareMedicalInfo === true) {
      const source = member ?? await PatientProfile.findOne({ user: req.user._id }).lean();
      medicalInfo = {
        consent: true,
        bloodGroup: source?.bloodGroup || "",
        allergies: source?.allergies ?? [],
        chronicConditions: source?.chronicConditions ?? [],
        currentMedications: source?.currentMedications ?? [],
      };
    }

    const fare = await estimateFare(ambulanceType, pickup.place, destination.place);
    const booking = await AmbulanceBooking.create({
      patient: req.user._id,
      member: member?._id ?? null,
      patientName: member?.fullName ?? req.user.fullName,
      contactMobile,
      isEmergency,
      ambulanceType,
      pickup: pickup.place,
      destination: destination.place ?? undefined,
      note: text(body.note, 300),
      fare,
      pickupCode: String(randomInt(1000, 10000)),
      shareToken: newShareToken(),
      medicalInfo,
      statusHistory: [{ status: "searching" }],
    });
    await offerToNearest(booking._id);
    const fresh = await AmbulanceBooking.findById(booking._id).select("+pickupCode +shareToken");
    return res.status(201).json({ message: "Looking for the nearest ambulance.", booking: await forPatient(fresh) });
  } catch (error) {
    return next(error);
  }
};

export const listMyBookings = async (req, res, next) => {
  try {
    const bookings = await AmbulanceBooking.find({ patient: req.user._id })
      .select("patientName status isEmergency ambulanceType pickup destination crew fare createdAt completedAt")
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    return res.json({ count: bookings.length, bookings });
  } catch (error) {
    return next(error);
  }
};

export const getMyBooking = async (req, res, next) => {
  try {
    const booking = await findMine(req, res, "+pickupCode +shareToken");
    if (!booking) return undefined;
    return res.json({ booking: await forPatient(booking) });
  } catch (error) {
    return next(error);
  }
};

export const cancelMyBooking = async (req, res, next) => {
  try {
    const booking = await findMine(req, res);
    if (!booking) return undefined;
    if (!["searching", "accepted", "arrived"].includes(booking.status)) {
      return res.status(409).json({ message: booking.status === "on_trip" ? "The trip has already started." : "This booking is already closed." });
    }
    const crewProvider = booking.provider;
    booking.set({
      status: "cancelled",
      cancelledBy: "patient",
      cancelledAt: new Date(),
      cancelReason: text(req.body?.reason, 300) || "Cancelled by patient",
      offeredVehicle: null,
      offerExpiresAt: undefined,
      shareExpiresAt: new Date(),
    });
    booking.statusHistory.push({ status: "cancelled" });
    await booking.save();
    announceChange(booking);
    if (crewProvider) {
      inBackground(notify(crewProvider, {
        type: "ambulance.cancelled",
        title: "Ambulance booking cancelled",
        body: `${booking.patientName} cancelled the request. You are free for new trips.`,
        link: "/ambulance-partner",
      }));
    }
    return res.json({ message: "Booking cancelled." });
  } catch (error) {
    return next(error);
  }
};

// Makes a new family link (the old one stops working at once).
export const renewShareLink = async (req, res, next) => {
  try {
    const booking = await findMine(req, res, "+shareToken");
    if (!booking) return undefined;
    if (!ACTIVE_STATUSES.includes(booking.status)) return res.status(409).json({ message: "Tracking links work only during a trip." });
    booking.shareToken = newShareToken();
    booking.shareExpiresAt = undefined;
    await booking.save();
    return res.json({ message: "New tracking link created. The old link no longer works.", sharePath: shareUrlPath(booking.shareToken) });
  } catch (error) {
    return next(error);
  }
};

export const stopSharing = async (req, res, next) => {
  try {
    const booking = await findMine(req, res, "+shareToken");
    if (!booking) return undefined;
    booking.shareToken = undefined;
    booking.shareExpiresAt = undefined;
    await booking.save();
    return res.json({ message: "Tracking link turned off." });
  } catch (error) {
    return next(error);
  }
};

const raiseAlert = async (booking, byRole, body) => {
  const message = text(body?.message, 300) || "Help needed";
  const coordinates = getCoordinates(body || {}) || {};
  booking.safetyAlerts.push({ byRole, message, ...coordinates });
  await booking.save();
  announceChange(booking);
  inBackground(notifyAdminsOfSafety(booking, `${byRole === "family" ? "Family member" : "Patient"}: ${message}`));
  if (byRole === "family") {
    inBackground(notify(booking.patient, {
      type: "ambulance.safety",
      title: "A family member raised a safety alert",
      body: message,
      link: `/ambulance/${booking._id}`,
    }));
  }
};

export const reportSafetyIssue = async (req, res, next) => {
  try {
    const booking = await findMine(req, res);
    if (!booking) return undefined;
    if (!["accepted", "arrived", "on_trip"].includes(booking.status)) {
      return res.status(409).json({ message: "Safety alerts are for trips in progress. In danger, call 112." });
    }
    await raiseAlert(booking, "patient", req.body);
    return res.json({ message: "Health Saathi's team has been alerted. If you are in danger, call 112 now." });
  } catch (error) {
    return next(error);
  }
};

export const rateBooking = async (req, res, next) => {
  try {
    const booking = await findMine(req, res);
    if (!booking) return undefined;
    const rating = Number(req.body?.rating);
    if (booking.status !== "completed") return res.status(409).json({ message: "You can rate a trip after it is completed." });
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: "Rating must be 1 to 5." });
    booking.rating = rating;
    await booking.save();
    return res.json({ message: "Thank you for rating this trip." });
  } catch (error) {
    return next(error);
  }
};

// ---------- Family tracking link (no sign-in) ----------

const findShared = async (req, res) => {
  const token = String(req.params.token || "");
  if (!/^[a-f0-9]{48}$/.test(token)) {
    res.status(404).json({ message: "This tracking link is not valid." });
    return null;
  }
  const booking = await AmbulanceBooking.findOne({ shareToken: token });
  const expired = booking?.shareExpiresAt && booking.shareExpiresAt <= new Date();
  if (!booking || expired) {
    res.status(404).json({ message: "This tracking link has expired or was turned off." });
    return null;
  }
  return booking;
};

export const getSharedTracking = async (req, res, next) => {
  try {
    const booking = await findShared(req, res);
    if (!booking) return undefined;
    res.set("Cache-Control", "no-store");
    return res.json({
      patientFirstName: String(booking.patientName).split(" ")[0],
      updatedAt: new Date(),
      tracking: await buildAmbulanceTracking(booking, { audience: "family" }),
    });
  } catch (error) {
    return next(error);
  }
};

export const reportSharedSafetyIssue = async (req, res, next) => {
  try {
    const booking = await findShared(req, res);
    if (!booking) return undefined;
    if (!["accepted", "arrived", "on_trip"].includes(booking.status)) {
      return res.status(409).json({ message: "The trip is not in progress. In danger, call 112." });
    }
    await raiseAlert(booking, "family", req.body);
    return res.json({ message: "Health Saathi's team and the patient have been alerted. If someone is in danger, call 112 now." });
  } catch (error) {
    return next(error);
  }
};


// ---------- Paying the fare online after the trip ----------

export const startAmbulancePayment = async (req, res, next) => {
  try {
    const booking = await findMine(req, res);
    if (!booking) return undefined;
    if (booking.status !== "completed" || booking.paymentStatus !== "unpaid" || !(booking.fare?.final > 0)) {
      return res.status(409).json({ message: "There is nothing to pay for this trip." });
    }
    if (!isOnlinePaymentEnabled()) return res.status(409).json({ message: "Online payment is not available. Pay the crew in cash." });
    if (!booking.payment?.razorpayOrderId) {
      const order = await createPaymentOrder({ amount: booking.fare.final, receipt: `amb_${booking._id}`, notes: { ambulanceBookingId: String(booking._id) } });
      booking.payment = { ...(booking.payment?.toObject?.() ?? {}), razorpayOrderId: order.id };
      await booking.save();
    }
    return res.json({
      checkout: {
        keyId: publicKeyId(),
        razorpayOrderId: booking.payment.razorpayOrderId,
        amount: Math.round(booking.fare.final * 100),
        currency: "INR",
        prefill: { name: req.user.fullName, email: req.user.email, contact: req.user.mobile },
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const verifyAmbulancePayment = async (req, res, next) => {
  try {
    const booking = await findMine(req, res);
    if (!booking) return undefined;
    const { razorpayOrderId, razorpayPaymentId, signature } = req.body || {};
    if (booking.payment?.razorpayOrderId !== razorpayOrderId || !razorpayPaymentId
      || !isValidCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature })) {
      return res.status(400).json({ message: "Payment could not be verified. If money was deducted it will be refunded." });
    }
    await markAmbulancePaid(razorpayOrderId, razorpayPaymentId);
    return res.json({ message: "Fare paid. Thank you." });
  } catch (error) {
    return next(error);
  }
};
