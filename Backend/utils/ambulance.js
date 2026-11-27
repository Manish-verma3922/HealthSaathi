// Ambulance dispatch: fixed fares, offering a request to the nearest free ambulance
// (one at a time, moving on when it declines or does not answer), and live tracking data.
import AmbulanceBooking, { ACTIVE_STATUSES, CREW_STATUSES } from "../models/AmbulanceBooking.js";
import AmbulanceProviderProfile from "../models/AmbulanceProviderProfile.js";
import AmbulanceVehicle from "../models/AmbulanceVehicle.js";
import User from "../models/User.js";
import { distanceFrom } from "./geo.js";
import { getRoute } from "./routing.js";
import { inBackground, notify } from "./notify.js";
import { emitToRoom, emitToUsers } from "./realtime.js";
import { nearbyHospitals } from "./hospitals.js";

export { nearbyHospitals };

const envNumber = (name, fallback) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

export const OFFER_SECONDS = () => envNumber("AMBULANCE_OFFER_SECONDS", 40);
const SEARCH_RADIUS_KM = () => envNumber("AMBULANCE_SEARCH_RADIUS_KM", 25);
// Give up and point the patient to 108 / 112 after this long without an ambulance.
const SEARCH_TIMEOUT_MS = () => envNumber("AMBULANCE_SEARCH_MINUTES", 4) * 60_000;
// An ambulance whose position is older than this is not offered new requests.
const LOCATION_FRESH_MS = 5 * 60_000;
// On the tracking page, a position older than this is shown as "not updating".
export const LIVE_WINDOW_MS = 90_000;
// Family links keep working this long after the trip ends, then stop.
export const SHARE_AFTER_TRIP_MS = 2 * 60 * 60_000;

// Platform-set fares, so a private operator cannot quote a different price at the door.
const DEFAULT_FARES = {
  bls: { baseFare: 500, perKm: 20 },
  als: { baseFare: 1500, perKm: 40 },
  neonatal: { baseFare: 2000, perKm: 45 },
  patient_transport: { baseFare: 400, perKm: 15 },
};
export const fareFor = (type) => {
  const key = DEFAULT_FARES[type] ? type : "bls";
  const prefix = `AMBULANCE_${key.toUpperCase()}`;
  return {
    baseFare: envNumber(`${prefix}_BASE_FARE`, DEFAULT_FARES[key].baseFare),
    perKm: envNumber(`${prefix}_PER_KM`, DEFAULT_FARES[key].perKm),
  };
};
export const fareTable = () => Object.fromEntries(Object.keys(DEFAULT_FARES).map((type) => [type, fareFor(type)]));

const point = (place) =>
  Number.isFinite(place?.latitude) && Number.isFinite(place?.longitude)
    ? { latitude: place.latitude, longitude: place.longitude }
    : null;

// Fare for a trip from pickup to destination; without a destination only the base fare is known.
export const estimateFare = async (type, pickup, destination) => {
  const { baseFare, perKm } = fareFor(type === "any" ? "bls" : type);
  const route = point(destination) ? await getRoute([point(pickup), point(destination)]) : null;
  const distanceKm = route?.distanceKm ?? null;
  return {
    baseFare,
    perKm,
    distanceKm,
    estimate: distanceKm === null ? baseFare : Math.round(baseFare + perKm * distanceKm),
  };
};

// ---------- Notifications ----------

const bookingLink = (booking) => `/ambulance/${booking._id}`;
const changed = (booking) => {
  emitToRoom("ambulance", booking._id, "ambulance:update", { bookingId: String(booking._id) });
  emitToUsers([booking.patient, booking.provider].filter(Boolean), "ambulance:update", { bookingId: String(booking._id) });
};
export const announceChange = changed;

export const notifyAdminsOfSafety = async (booking, message) => {
  const admins = await User.find({ role: "admin", isActive: true }).select("_id").lean();
  await notify(admins.map((admin) => admin._id), {
    type: "ambulance.safety",
    title: `Safety alert on ambulance trip ${String(booking._id).slice(-6).toUpperCase()}`,
    body: message,
    link: "/admin",
    email: true,
  });
};

// ---------- Dispatch ----------

// Approved, online ambulances of approved providers, with a fresh position and no trip in hand.
const freeVehicles = async (type) => {
  const filter = {
    status: "approved",
    isOnline: true,
    "currentLocation.updatedAt": { $gte: new Date(Date.now() - LOCATION_FRESH_MS) },
  };
  if (type && type !== "any") filter.type = type;
  const [vehicles, busy, offered] = await Promise.all([
    AmbulanceVehicle.find(filter).select("provider type currentLocation").lean(),
    AmbulanceBooking.distinct("vehicle", { status: { $in: CREW_STATUSES } }),
    AmbulanceBooking.distinct("offeredVehicle", { status: "searching", offerExpiresAt: { $gt: new Date() } }),
  ]);
  const taken = new Set([...busy, ...offered].filter(Boolean).map(String));
  const candidates = vehicles.filter((vehicle) => !taken.has(String(vehicle._id)));
  if (!candidates.length) return [];
  const providerIds = [...new Set(candidates.map((vehicle) => String(vehicle.provider)))];
  const [approvedProviders, activeUsers] = await Promise.all([
    AmbulanceProviderProfile.distinct("user", { user: { $in: providerIds }, isApproved: true }),
    User.distinct("_id", { _id: { $in: providerIds }, isActive: true }),
  ]);
  const allowed = new Set(approvedProviders.map(String).filter((id) => activeUsers.map(String).includes(id)));
  return candidates.filter((vehicle) => allowed.has(String(vehicle.provider)));
};

// Offers the request to the nearest suitable ambulance that has not declined it.
// Returns the updated booking, or null when nobody is free right now.
export const offerToNearest = async (bookingId) => {
  const booking = await AmbulanceBooking.findById(bookingId).lean();
  if (booking?.status !== "searching") return null;

  if (Date.now() - new Date(booking.searchStartedAt).getTime() > SEARCH_TIMEOUT_MS()) {
    const ended = await AmbulanceBooking.findOneAndUpdate(
      { _id: booking._id, status: "searching" },
      {
        $set: { status: "no_ambulance", offeredVehicle: null, cancelledBy: "system", cancelledAt: new Date() },
        $unset: { offerExpiresAt: 1 },
        $push: { statusHistory: { status: "no_ambulance" } },
      },
      { returnDocument: "after" },
    );
    if (ended) {
      changed(ended);
      inBackground(notify(ended.patient, {
        type: "ambulance.none",
        title: "No ambulance accepted your request",
        body: "Please call 108 (ambulance) or 112 (emergency) right away.",
        link: bookingLink(ended),
      }));
    }
    return null;
  }

  const declined = new Set((booking.declinedVehicles || []).map(String));
  const ranked = (await freeVehicles(booking.ambulanceType))
    .filter((vehicle) => !declined.has(String(vehicle._id)))
    .map((vehicle) => ({ ...vehicle, distance: distanceFrom(vehicle.currentLocation, booking.pickup) }))
    .filter((vehicle) => vehicle.distance !== null && vehicle.distance <= SEARCH_RADIUS_KM())
    .sort((first, second) => first.distance - second.distance);

  for (const vehicle of ranked) {
    // Only offer while nobody else holds a live offer for this booking.
    const offered = await AmbulanceBooking.findOneAndUpdate(
      {
        _id: booking._id,
        status: "searching",
        $or: [{ offeredVehicle: null }, { offerExpiresAt: { $lte: new Date() } }],
      },
      { $set: { offeredVehicle: vehicle._id, offerExpiresAt: new Date(Date.now() + OFFER_SECONDS() * 1000) } },
      { returnDocument: "after" },
    );
    if (!offered) return null;
    // Two bookings may have picked the same ambulance at once; keep only the older offer.
    const competing = await AmbulanceBooking.countDocuments({
      _id: { $ne: booking._id }, status: "searching", offeredVehicle: vehicle._id, offerExpiresAt: { $gt: new Date() },
    });
    if (competing > 0) {
      await AmbulanceBooking.updateOne({ _id: booking._id, offeredVehicle: vehicle._id }, { $set: { offeredVehicle: null }, $unset: { offerExpiresAt: 1 } });
      continue;
    }
    emitToUsers(vehicle.provider, "ambulance:offer", { bookingId: String(booking._id) });
    inBackground(notify(vehicle.provider, {
      type: "ambulance.offer",
      title: booking.isEmergency ? "🚨 Emergency ambulance request" : "New ambulance request",
      body: `Pickup ${vehicle.distance} km away. Accept within ${OFFER_SECONDS()} seconds.`,
      link: "/ambulance-partner",
    }));
    changed(offered);
    return offered;
  }
  return null;
};

// The offered ambulance declined, or its time ran out: move on to the next nearest.
export const passOffer = async (bookingId, vehicleId) => {
  const updated = await AmbulanceBooking.findOneAndUpdate(
    { _id: bookingId, status: "searching", offeredVehicle: vehicleId },
    { $set: { offeredVehicle: null }, $unset: { offerExpiresAt: 1 }, $addToSet: { declinedVehicles: vehicleId } },
    { returnDocument: "after" },
  );
  if (!updated) return null;
  return offerToNearest(bookingId);
};

let sweepRunning = false;

// Runs every few seconds: expires unanswered offers and keeps searching for waiting requests.
export const sweepAmbulanceRequests = async () => {
  if (sweepRunning) return;
  sweepRunning = true;
  try {
    const expired = await AmbulanceBooking.find({ status: "searching", offerExpiresAt: { $lte: new Date() } })
      .select("offeredVehicle").limit(50).lean();
    for (const booking of expired) await passOffer(booking._id, booking.offeredVehicle);

    const waiting = await AmbulanceBooking.find({ status: "searching", offeredVehicle: null })
      .select("_id").sort({ isEmergency: -1, searchStartedAt: 1 }).limit(50).lean();
    for (const booking of waiting) await offerToNearest(booking._id);
  } finally {
    sweepRunning = false;
  }
};

// ---------- Tracking ----------

// Live map data. `audience` limits what is shown: the family link never sees phone numbers
// of the patient, the pickup code or medical details.
export const buildAmbulanceTracking = async (booking, { audience }) => {
  const vehicle = booking.vehicle && CREW_STATUSES.includes(booking.status)
    ? await AmbulanceVehicle.findById(booking.vehicle).select("currentLocation").lean()
    : null;
  const location = point(vehicle?.currentLocation);
  const updatedAt = vehicle?.currentLocation?.updatedAt ?? null;
  const isLive = Boolean(updatedAt && Date.now() - new Date(updatedAt).getTime() < LIVE_WINDOW_MS);

  let route = null;
  let etaTarget = null;
  if (location && ["accepted", "arrived"].includes(booking.status)) {
    route = await getRoute([location, point(booking.pickup)]);
    etaTarget = "pickup";
  } else if (location && booking.status === "on_trip" && point(booking.destination)) {
    route = await getRoute([location, point(booking.destination)]);
    etaTarget = "destination";
  }

  const crew = booking.crew?.vehicleNumber
    ? {
      vehicleNumber: booking.crew.vehicleNumber,
      type: booking.crew.type,
      providerName: booking.crew.providerName,
      // Family sees the driver's first name only; the patient sees full details to call.
      driverName: audience === "family" ? String(booking.crew.driverName).split(" ")[0] : booking.crew.driverName,
      ...(audience === "family" ? {} : { driverMobile: booking.crew.driverMobile, attendantName: booking.crew.attendantName }),
      isVerified: true,
    }
    : null;

  return {
    status: booking.status,
    isEmergency: booking.isEmergency,
    ambulanceType: booking.ambulanceType,
    pickup: { ...point(booking.pickup), address: booking.pickup?.address ?? "" },
    destination: point(booking.destination) || booking.destination?.name
      ? { ...point(booking.destination), name: booking.destination?.name ?? "", address: booking.destination?.address ?? "" }
      : null,
    ambulance: location ? { ...location, updatedAt, isLive } : null,
    route: route ? { coordinates: route.coordinates, distanceKm: route.distanceKm, isApproximate: route.isApproximate } : null,
    eta: route ? { minutes: route.durationMinutes, to: etaTarget } : null,
    crew,
    timeline: (booking.statusHistory ?? []).map(({ status, at }) => ({ status, at })),
    hasOpenSafetyAlert: (booking.safetyAlerts ?? []).some((alert) => !alert.resolvedAt),
  };
};

export const isActive = (booking) => ACTIVE_STATUSES.includes(booking.status);

// Online fare payment after the trip (checkout callback and webhook both land here).
export const markAmbulancePaid = async (razorpayOrderId, razorpayPaymentId) => {
  const paid = await AmbulanceBooking.findOneAndUpdate(
    { "payment.razorpayOrderId": razorpayOrderId, paymentStatus: "unpaid" },
    { $set: { paymentStatus: "paid", paymentMethod: "online", "payment.razorpayPaymentId": razorpayPaymentId, "payment.paidAt": new Date() } },
    { returnDocument: "after" },
  );
  if (paid) {
    changed(paid);
    inBackground(notify(paid.provider, {
      type: "ambulance.paid",
      title: "Trip fare paid online",
      body: `${paid.patientName} paid ₹${paid.fare?.final} online. Do not collect cash for this trip.`,
      link: "/ambulance-partner",
    }));
  }
  return paid;
};
