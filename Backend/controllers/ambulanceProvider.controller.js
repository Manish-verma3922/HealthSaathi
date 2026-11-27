import mongoose from "mongoose";
import AmbulanceBooking, { CREW_STATUSES } from "../models/AmbulanceBooking.js";
import AmbulanceProviderProfile from "../models/AmbulanceProviderProfile.js";
import AmbulanceVehicle, {
  AMBULANCE_TYPES,
  DOCUMENT_KINDS,
  EQUIPMENT,
  REQUIRED_DOCUMENTS,
  VEHICLE_NUMBER,
} from "../models/AmbulanceVehicle.js";
import { getCoordinates } from "../utils/geo.js";
import { getRoute } from "../utils/routing.js";
import { inBackground, notify } from "../utils/notify.js";
import { emitToRoom } from "../utils/realtime.js";
import { MAX_PRESCRIPTION_BYTES, detectFileType, saveFile } from "../utils/prescriptionFiles.js";
import {
  SHARE_AFTER_TRIP_MS,
  announceChange,
  fareFor,
  notifyAdminsOfSafety,
  offerToNearest,
  passOffer,
} from "../utils/ambulance.js";

export const DOCUMENT_BUCKET = "ambulance_documents";
const MOBILE = /^[6-9]\d{9}$/;
const LICENSE = /^[A-Z]{2}[0-9]{2}[A-Z0-9 -]{9,16}$/;
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const normaliseNumber = (value) => String(value ?? "").toUpperCase().replace(/[\s-]+/g, "");
const VEHICLE_FIELDS = "vehicleNumber type model equipment driver attendantName status reviewNote isOnline currentLocation documents.kind documents.fileName documents.uploadedAt documents._id approvedAt";

const myVehicle = async (req, res, vehicleId = req.params.vehicleId ?? req.body?.vehicleId) => {
  if (!mongoose.isValidObjectId(vehicleId)) {
    res.status(400).json({ message: "Choose one of your ambulances." });
    return null;
  }
  const vehicle = await AmbulanceVehicle.findOne({ _id: vehicleId, provider: req.user._id });
  if (!vehicle) res.status(404).json({ message: "Ambulance was not found." });
  return vehicle;
};

const hasActiveTrip = (vehicleId) => AmbulanceBooking.exists({ vehicle: vehicleId, status: { $in: CREW_STATUSES } });
const missingDocuments = (vehicle) => REQUIRED_DOCUMENTS.filter((kind) => !vehicle.documents.some((doc) => doc.kind === kind));
const publicVehicle = (vehicle) => {
  const plain = typeof vehicle.toObject === "function" ? vehicle.toObject() : vehicle;
  return {
    ...plain,
    documents: (plain.documents ?? []).map(({ _id, kind, fileName, uploadedAt }) => ({ _id, kind, fileName, uploadedAt })),
    missingDocuments: REQUIRED_DOCUMENTS.filter((kind) => !(plain.documents ?? []).some((doc) => doc.kind === kind)),
  };
};

// Back to the admin for a fresh check (and off duty) after a safety-relevant change.
const needsReview = (vehicle, reason) => {
  if (vehicle.status === "pending") return;
  vehicle.status = "pending";
  vehicle.isOnline = false;
  vehicle.reviewNote = reason;
};

const readVehicle = (body, { requireAll }) => {
  const update = {};
  if (body.vehicleNumber !== undefined) {
    const number = normaliseNumber(body.vehicleNumber);
    if (!VEHICLE_NUMBER.test(number)) return { error: "Enter the vehicle number as on the RC, e.g. UP53AB1234." };
    update.vehicleNumber = number;
  }
  if (body.type !== undefined) {
    if (!AMBULANCE_TYPES.includes(body.type)) return { error: "Choose the ambulance type." };
    update.type = body.type;
  }
  if (body.model !== undefined) update.model = text(body.model, 80);
  if (body.attendantName !== undefined) update.attendantName = text(body.attendantName, 120);
  if (body.equipment !== undefined) {
    if (!Array.isArray(body.equipment) || !body.equipment.every((item) => EQUIPMENT.includes(item))) return { error: "Equipment list is invalid." };
    update.equipment = [...new Set(body.equipment)];
  }
  if (body.driver !== undefined) {
    const name = text(body.driver?.name, 120);
    const mobile = text(body.driver?.mobile, 15);
    const licenseNumber = normaliseNumber(body.driver?.licenseNumber);
    if (name.length < 2) return { error: "Enter the driver's full name." };
    if (!MOBILE.test(mobile)) return { error: "Enter the driver's 10-digit mobile number." };
    if (!LICENSE.test(licenseNumber)) return { error: "Enter the driver's licence number, e.g. UP5320190012345." };
    update.driver = { name, mobile, licenseNumber };
  }
  if (requireAll && (!update.vehicleNumber || !update.type || !update.driver)) {
    return { error: "Vehicle number, type and driver details are required." };
  }
  return { update };
};

// What the crew sees for a trip: enough to reach and help the patient, nothing more.
const tripForCrew = (booking) => ({
  _id: booking._id,
  status: booking.status,
  isEmergency: booking.isEmergency,
  ambulanceType: booking.ambulanceType,
  patientName: booking.patientName,
  contactMobile: CREW_STATUSES.includes(booking.status) ? booking.contactMobile : undefined,
  pickup: booking.pickup,
  destination: booking.destination,
  note: booking.note,
  fare: booking.fare,
  vehicle: booking.vehicle,
  // Shared only with consent, and only while the trip is in progress.
  medicalInfo: CREW_STATUSES.includes(booking.status) && booking.medicalInfo?.consent ? booking.medicalInfo : undefined,
  offerExpiresAt: booking.status === "searching" ? booking.offerExpiresAt : undefined,
  offeredVehicle: booking.status === "searching" ? booking.offeredVehicle : undefined,
  acceptedAt: booking.acceptedAt,
  completedAt: booking.completedAt,
  createdAt: booking.createdAt,
});

export const getProviderStatus = async (req, res, next) => {
  try {
    const [profile, vehicles] = await Promise.all([
      AmbulanceProviderProfile.findOne({ user: req.user._id }).lean(),
      AmbulanceVehicle.find({ provider: req.user._id }).select(VEHICLE_FIELDS).sort({ createdAt: 1 }).lean(),
    ]);
    const vehicleIds = vehicles.map((vehicle) => vehicle._id);
    const [offers, active, recent] = await Promise.all([
      AmbulanceBooking.find({ status: "searching", offeredVehicle: { $in: vehicleIds }, offerExpiresAt: { $gt: new Date() } }).lean(),
      AmbulanceBooking.find({ vehicle: { $in: vehicleIds }, status: { $in: CREW_STATUSES } }).lean(),
      AmbulanceBooking.find({ provider: req.user._id, status: { $in: ["completed", "cancelled"] } })
        .select("patientName status pickup destination fare completedAt cancelledAt createdAt vehicle paymentStatus paymentMethod")
        .sort({ updatedAt: -1 }).limit(20).lean(),
    ]);
    return res.json({
      profile,
      vehicles: vehicles.map(publicVehicle),
      requiredDocuments: REQUIRED_DOCUMENTS,
      fares: Object.fromEntries(AMBULANCE_TYPES.map((type) => [type, fareFor(type)])),
      offers: offers.map(tripForCrew),
      activeTrips: active.map(tripForCrew),
      recentTrips: recent,
    });
  } catch (error) {
    return next(error);
  }
};

export const addVehicle = async (req, res, next) => {
  try {
    const { update, error } = readVehicle(req.body || {}, { requireAll: true });
    if (error) return res.status(400).json({ message: error });
    if (await AmbulanceVehicle.exists({ vehicleNumber: update.vehicleNumber })) {
      return res.status(409).json({ message: "This vehicle is already registered on Health Saathi." });
    }
    const vehicle = await AmbulanceVehicle.create({ ...update, provider: req.user._id });
    return res.status(201).json({ message: "Ambulance added. Upload its documents for verification.", vehicle: publicVehicle(vehicle) });
  } catch (error) {
    return next(error);
  }
};

export const updateVehicle = async (req, res, next) => {
  try {
    const vehicle = await myVehicle(req, res);
    if (!vehicle) return undefined;
    const { vehicleNumber: _ignored, ...body } = req.body || {};
    const { update, error } = readVehicle(body, { requireAll: false });
    if (error) return res.status(400).json({ message: error });
    if (!Object.keys(update).length) return res.status(400).json({ message: "Nothing to update." });
    if (await hasActiveTrip(vehicle._id)) return res.status(409).json({ message: "Finish the current trip before changing this ambulance." });

    const driverChanged = update.driver && (
      update.driver.licenseNumber !== vehicle.driver.licenseNumber || update.driver.name !== vehicle.driver.name
    );
    const typeChanged = update.type && update.type !== vehicle.type;
    vehicle.set(update);
    if (driverChanged) {
      // A new driver must be checked again: their licence, police verification and photo.
      vehicle.documents = vehicle.documents.filter((doc) => !["driver_license", "police_verification", "driver_photo"].includes(doc.kind));
      needsReview(vehicle, "New driver: upload their licence, police verification and photo for a fresh check.");
    } else if (typeChanged) {
      needsReview(vehicle, "Ambulance type changed: waiting for a fresh check.");
    }
    await vehicle.save();
    return res.json({
      message: driverChanged || typeChanged ? "Saved. The ambulance needs a fresh check before it can go online." : "Ambulance updated.",
      vehicle: publicVehicle(vehicle),
    });
  } catch (error) {
    return next(error);
  }
};

// Body: { kind, fileName, data } with data as base64 (or a data: URL). Replaces any earlier file of that kind.
export const uploadVehicleDocument = async (req, res, next) => {
  try {
    const vehicle = await myVehicle(req, res);
    if (!vehicle) return undefined;
    const { kind, fileName, data } = req.body || {};
    if (!DOCUMENT_KINDS.includes(kind)) return res.status(400).json({ message: "Choose which document this is." });
    if (typeof data !== "string" || !data) return res.status(400).json({ message: "Choose a file to upload." });
    const base64 = data.replace(/^data:[^;]+;base64,/, "");
    if (!/^[A-Za-z0-9+/]+=*$/.test(base64)) return res.status(400).json({ message: "The file could not be read." });
    const buffer = Buffer.from(base64, "base64");
    if (!buffer.length) return res.status(400).json({ message: "The file is empty." });
    if (buffer.length > MAX_PRESCRIPTION_BYTES) return res.status(413).json({ message: "Files must be 5 MB or smaller." });
    const mimeType = detectFileType(buffer);
    if (!mimeType) return res.status(415).json({ message: "Upload a clear photo (JPG or PNG) or a PDF." });
    if (await hasActiveTrip(vehicle._id)) return res.status(409).json({ message: "Finish the current trip before changing documents." });

    const safeName = (text(fileName, 120) || kind).replace(/[^\w.\- ]+/g, "_");
    const fileId = await saveFile(buffer, { fileName: safeName, mimeType, ownerId: req.user._id }, DOCUMENT_BUCKET);
    vehicle.documents = [...vehicle.documents.filter((doc) => doc.kind !== kind), { kind, fileId, fileName: safeName, mimeType }];
    // An approved ambulance with a replaced paper is checked again before its next trip.
    needsReview(vehicle, "A document was replaced: waiting for a fresh check.");
    if (vehicle.status === "rejected" && !missingDocuments(vehicle).length) vehicle.status = "pending";
    await vehicle.save();
    return res.status(201).json({ message: "Document uploaded.", vehicle: publicVehicle(vehicle) });
  } catch (error) {
    return next(error);
  }
};

export const setVehicleOnline = async (req, res, next) => {
  try {
    const vehicle = await myVehicle(req, res);
    if (!vehicle) return undefined;
    if (typeof req.body?.isOnline !== "boolean") return res.status(400).json({ message: "isOnline must be true or false." });
    if (req.body.isOnline) {
      const profile = await AmbulanceProviderProfile.findOne({ user: req.user._id }).select("isApproved").lean();
      if (!profile?.isApproved) return res.status(403).json({ message: "Your provider account is waiting for verification." });
      if (vehicle.status !== "approved") return res.status(403).json({ message: "This ambulance is not verified yet." });
      if (missingDocuments(vehicle).length) return res.status(403).json({ message: "Upload all required documents first." });
    } else if (await hasActiveTrip(vehicle._id)) {
      return res.status(409).json({ message: "You cannot go offline during a trip." });
    }
    vehicle.isOnline = req.body.isOnline;
    await vehicle.save();
    if (vehicle.isOnline) inBackground(offerWaiting());
    return res.json({ message: vehicle.isOnline ? "You are online. Keep this page open to receive requests." : "You are offline.", vehicle: publicVehicle(vehicle) });
  } catch (error) {
    return next(error);
  }
};

const offerWaiting = async () => {
  const waiting = await AmbulanceBooking.find({ status: "searching", offeredVehicle: null }).select("_id").limit(20).lean();
  for (const booking of waiting) await offerToNearest(booking._id);
};

export const updateVehicleLocation = async (req, res, next) => {
  try {
    const coordinates = getCoordinates(req.body || {});
    if (!coordinates) return res.status(400).json({ message: "Provide valid latitude and longitude coordinates." });
    const vehicle = await myVehicle(req, res);
    if (!vehicle) return undefined;
    vehicle.currentLocation = { ...coordinates, updatedAt: new Date() };
    await vehicle.save();
    // Patients and family following this ambulance see it move at once.
    const trips = await AmbulanceBooking.find({ vehicle: vehicle._id, status: { $in: CREW_STATUSES } }).select("_id").lean();
    trips.forEach((trip) => emitToRoom("ambulance", trip._id, "ambulance:update", { bookingId: String(trip._id) }));
    if (vehicle.isOnline && !trips.length) inBackground(offerWaiting());
    return res.json({ message: "Location updated." });
  } catch (error) {
    return next(error);
  }
};

export const acceptOffer = async (req, res, next) => {
  try {
    const vehicle = await myVehicle(req, res);
    if (!vehicle) return undefined;
    if (!mongoose.isValidObjectId(req.params.bookingId)) return res.status(400).json({ message: "Booking identifier is invalid." });
    if (vehicle.status !== "approved" || !vehicle.isOnline) return res.status(403).json({ message: "Go online with a verified ambulance first." });
    if (await hasActiveTrip(vehicle._id)) return res.status(409).json({ message: "This ambulance is already on a trip." });
    const profile = await AmbulanceProviderProfile.findOne({ user: req.user._id }).select("providerName isApproved").lean();
    if (!profile?.isApproved) return res.status(403).json({ message: "Your provider account is waiting for verification." });

    const now = new Date();
    const booking = await AmbulanceBooking.findOneAndUpdate(
      { _id: req.params.bookingId, status: "searching", offeredVehicle: vehicle._id, offerExpiresAt: { $gt: now } },
      {
        $set: {
          status: "accepted",
          vehicle: vehicle._id,
          provider: req.user._id,
          acceptedAt: now,
          offeredVehicle: null,
          crew: {
            vehicleNumber: vehicle.vehicleNumber,
            type: vehicle.type,
            driverName: vehicle.driver.name,
            driverMobile: vehicle.driver.mobile,
            attendantName: vehicle.attendantName,
            providerName: profile.providerName,
          },
        },
        $unset: { offerExpiresAt: 1 },
        $push: { statusHistory: { status: "accepted", at: now } },
      },
      { returnDocument: "after" },
    );
    if (!booking) return res.status(409).json({ message: "This request is no longer available." });
    announceChange(booking);
    inBackground(notify(booking.patient, {
      type: "ambulance.accepted",
      title: "Ambulance is on the way",
      body: `${vehicle.vehicleNumber} · driver ${vehicle.driver.name}. Check the number plate before boarding and give the pickup code only to this crew.`,
      link: `/ambulance/${booking._id}`,
    }));
    return res.json({ message: "Request accepted. Head to the pickup point.", trip: tripForCrew(booking) });
  } catch (error) {
    return next(error);
  }
};

export const declineOffer = async (req, res, next) => {
  try {
    const vehicle = await myVehicle(req, res);
    if (!vehicle) return undefined;
    if (!mongoose.isValidObjectId(req.params.bookingId)) return res.status(400).json({ message: "Booking identifier is invalid." });
    await passOffer(req.params.bookingId, vehicle._id);
    return res.json({ message: "Request passed to the next nearest ambulance." });
  } catch (error) {
    return next(error);
  }
};

const myTrip = async (req, res, statuses, extraFields = "") => {
  if (!mongoose.isValidObjectId(req.params.bookingId)) {
    res.status(400).json({ message: "Booking identifier is invalid." });
    return null;
  }
  const booking = await AmbulanceBooking.findOne({ _id: req.params.bookingId, provider: req.user._id }).select(extraFields);
  if (!booking) {
    res.status(404).json({ message: "Trip was not found." });
    return null;
  }
  if (!statuses.includes(booking.status)) {
    res.status(409).json({ message: "This step is not possible at the trip's current stage." });
    return null;
  }
  return booking;
};

const moveTrip = async (booking, status, extra = {}) => {
  booking.set({ status, ...extra });
  booking.statusHistory.push({ status });
  await booking.save();
  announceChange(booking);
};

export const markArrived = async (req, res, next) => {
  try {
    const booking = await myTrip(req, res, ["accepted"]);
    if (!booking) return undefined;
    await moveTrip(booking, "arrived", { arrivedAt: new Date() });
    inBackground(notify(booking.patient, {
      type: "ambulance.arrived",
      title: "Ambulance has arrived",
      body: `Check the number plate ${booking.crew.vehicleNumber}, then tell the crew your pickup code.`,
      link: `/ambulance/${booking._id}`,
    }));
    return res.json({ message: "Marked as arrived.", trip: tripForCrew(booking) });
  } catch (error) {
    return next(error);
  }
};

// The crew enters the code the patient reads out: proof that the right ambulance met the right patient.
export const startTrip = async (req, res, next) => {
  try {
    const booking = await myTrip(req, res, ["accepted", "arrived"], "+pickupCode");
    if (!booking) return undefined;
    if (String(req.body?.code ?? "").trim() !== booking.pickupCode) {
      return res.status(400).json({ message: "That pickup code is wrong. Ask the patient or family for the 4-digit code." });
    }
    await moveTrip(booking, "on_trip", { startedAt: new Date(), arrivedAt: booking.arrivedAt ?? new Date() });
    return res.json({ message: "Trip started. Drive safely.", trip: tripForCrew(booking) });
  } catch (error) {
    return next(error);
  }
};

export const completeTrip = async (req, res, next) => {
  try {
    const booking = await myTrip(req, res, ["on_trip"]);
    if (!booking) return undefined;
    // Without a destination (SOS), the fare uses the road distance from pickup to where the trip ended.
    let { estimate: final, distanceKm } = booking.fare ?? {};
    if (booking.fare?.distanceKm === null || booking.fare?.distanceKm === undefined) {
      const vehicle = await AmbulanceVehicle.findById(booking.vehicle).select("currentLocation").lean();
      const route = vehicle?.currentLocation?.latitude !== undefined
        ? await getRoute([booking.pickup, vehicle.currentLocation])
        : null;
      distanceKm = route?.distanceKm ?? 0;
      final = Math.round(booking.fare.baseFare + booking.fare.perKm * distanceKm);
    }
    await moveTrip(booking, "completed", {
      completedAt: new Date(),
      "fare.final": final,
      "fare.distanceKm": distanceKm,
      shareExpiresAt: new Date(Date.now() + SHARE_AFTER_TRIP_MS),
    });
    inBackground(notify(booking.patient, {
      type: "ambulance.completed",
      title: "Ambulance trip completed",
      body: `Fare ₹${final}. Please do not pay more than this. Rate your trip in Health Saathi.`,
      link: `/ambulance/${booking._id}`,
    }));
    return res.json({ message: `Trip completed. Collect ₹${final}.`, trip: tripForCrew(booking) });
  } catch (error) {
    return next(error);
  }
};

// The crew cannot make it after all: the request goes back to the next nearest ambulance.
export const crewCancelTrip = async (req, res, next) => {
  try {
    const booking = await myTrip(req, res, ["accepted", "arrived"]);
    if (!booking) return undefined;
    const vehicleId = booking.vehicle;
    booking.set({
      status: "searching",
      vehicle: null,
      provider: null,
      crew: undefined,
      acceptedAt: undefined,
      arrivedAt: undefined,
      searchStartedAt: new Date(),
    });
    booking.declinedVehicles.addToSet(vehicleId);
    booking.statusHistory.push({ status: "searching" });
    await booking.save();
    await AmbulanceProviderProfile.updateOne({ user: req.user._id }, { $inc: { cancelledTrips: 1 } });
    announceChange(booking);
    inBackground(notify(booking.patient, {
      type: "ambulance.reassigning",
      title: "Finding another ambulance",
      body: "The ambulance that accepted could not come. We are sending the request to the next nearest one. In an emergency, also call 108.",
      link: `/ambulance/${booking._id}`,
    }));
    await offerToNearest(booking._id);
    return res.json({ message: "Trip released. It is being offered to another ambulance." });
  } catch (error) {
    return next(error);
  }
};

// The crew records that the patient paid the fixed fare in cash.
export const markCashCollected = async (req, res, next) => {
  try {
    const booking = await myTrip(req, res, ["completed"]);
    if (!booking) return undefined;
    if (booking.paymentStatus === "paid") return res.status(409).json({ message: "This trip is already paid." });
    booking.paymentMethod = "cod";
    booking.paymentStatus = "paid";
    booking.payment = { ...(booking.payment?.toObject?.() ?? {}), cashCollectedAt: new Date() };
    await booking.save();
    announceChange(booking);
    return res.json({ message: "Cash payment recorded." });
  } catch (error) {
    return next(error);
  }
};

export const crewSafetyAlert = async (req, res, next) => {
  try {
    const booking = await myTrip(req, res, CREW_STATUSES);
    if (!booking) return undefined;
    const message = text(req.body?.message, 300) || "Crew needs help";
    booking.safetyAlerts.push({ byRole: "crew", message, ...(getCoordinates(req.body || {}) || {}) });
    await booking.save();
    announceChange(booking);
    inBackground(notifyAdminsOfSafety(booking, `Crew of ${booking.crew?.vehicleNumber}: ${message}`));
    return res.json({ message: "Health Saathi's team has been alerted. In danger, call 112." });
  } catch (error) {
    return next(error);
  }
};
