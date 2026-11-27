// Automatic delivery-partner assignment.
// When a store accepts an order, the nearest free rider gets it. If nobody is free, the order
// waits and is handed out as soon as a rider comes online, moves into range or finishes a trip.
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import Order from "../models/Order.js";
import User from "../models/User.js";
import { distanceFrom } from "./geo.js";
import { notifyRiderAssigned, notifyRiderNewDelivery } from "./notify.js";
import { cashHeldBy } from "./riderCash.js";

const PICKUP_RADIUS_KM = Number(process.env.DELIVERY_PICKUP_RADIUS_KM || 10);
// Riders whose last location is older than this are treated as away.
const LOCATION_FRESH_MS = Number(process.env.RIDER_LOCATION_FRESH_MINUTES || 15) * 60_000;
const ACTIVE_STATUSES = ["assigned", "picked_up"];

// Online, approved, active riders with a recent location and no delivery in hand.
const freeRiders = async () => {
  const [profiles, busy] = await Promise.all([
    DeliveryBoyProfile.find({
      isApproved: true,
      isOnline: true,
      "currentLocation.updatedAt": { $gte: new Date(Date.now() - LOCATION_FRESH_MS) },
    }).select("user currentLocation").lean(),
    Order.distinct("deliveryPartner", { status: { $in: ACTIVE_STATUSES } }),
  ]);
  const busyIds = new Set(busy.map(String));
  const candidates = profiles.filter((profile) => !busyIds.has(String(profile.user)));
  if (!candidates.length) return [];
  const users = await User.find({ _id: { $in: candidates.map((p) => p.user) }, isActive: true })
    .select("fullName").lean();
  const names = new Map(users.map((user) => [String(user._id), user.fullName]));
  const active = candidates.filter((profile) => names.has(String(profile.user)));
  // Riders holding too much collected cash get only prepaid orders until they hand it over.
  const cash = await cashHeldBy(active.map((profile) => profile.user));
  return active.map((profile) => ({
    userId: profile.user,
    name: names.get(String(profile.user)),
    location: profile.currentLocation,
    overCashLimit: Boolean(cash.get(String(profile.user))?.overLimit),
  }));
};

// Tries riders nearest-first. Returns the assigned order, or null if nobody suitable is free.
const assignToNearest = async (order, riders) => {
  const declined = new Set((order.declinedBy || []).map(String));
  const ranked = riders
    .filter((rider) => !declined.has(String(rider.userId)))
    .filter((rider) => !(order.paymentMethod === "cod" && rider.overCashLimit))
    .map((rider) => ({ ...rider, distance: distanceFrom(rider.location, order.pharmacy) }))
    .filter((rider) => rider.distance !== null && rider.distance <= PICKUP_RADIUS_KM)
    .sort((first, second) => first.distance - second.distance);

  for (const rider of ranked) {
    // Only one assignment can win the order: it must still be accepted and unassigned.
    const assigned = await Order.findOneAndUpdate(
      { _id: order._id, status: "accepted", deliveryPartner: null },
      { $set: { deliveryPartner: rider.userId, status: "assigned", assignedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!assigned) return null; // someone else took it meanwhile
    // Two orders may have picked the same rider at the same moment; keep only one.
    const activeCount = await Order.countDocuments({ deliveryPartner: rider.userId, status: { $in: ACTIVE_STATUSES } });
    if (activeCount > 1) {
      await Order.updateOne(
        { _id: order._id, deliveryPartner: rider.userId, status: "assigned" },
        { $set: { status: "accepted", deliveryPartner: null }, $unset: { assignedAt: 1 } },
      );
      continue;
    }
    await Promise.all([
      notifyRiderNewDelivery(assigned, rider.userId),
      notifyRiderAssigned(assigned, rider.name),
    ]);
    return assigned;
  }
  return null;
};

const loadWaiting = (filter = {}) =>
  Order.find({ status: "accepted", deliveryPartner: null, ...filter })
    .select("pharmacy declinedBy acceptedAt customer paymentMethod")
    .populate("pharmacy", "latitude longitude owner")
    .sort({ acceptedAt: 1 })
    .limit(50)
    .lean();

// Called right after a store accepts an order (or a rider declines it).
export const autoAssignOrder = async (orderId) => {
  const [order] = await loadWaiting({ _id: orderId });
  if (!order) return null;
  return assignToNearest(order, await freeRiders());
};

let sweepRunning = false;
let lastSweep = 0;

// Hands waiting orders (oldest first) to free riders. Safe to call often: runs one at a time
// and at most every few seconds unless forced.
export const assignWaitingOrders = async ({ force = false } = {}) => {
  if (sweepRunning || (!force && Date.now() - lastSweep < 5_000)) return 0;
  sweepRunning = true;
  lastSweep = Date.now();
  try {
    const waiting = await loadWaiting();
    if (!waiting.length) return 0;
    let riders = await freeRiders();
    let assignedCount = 0;
    for (const order of waiting) {
      if (!riders.length) break;
      const assigned = await assignToNearest(order, riders);
      if (assigned) {
        assignedCount += 1;
        riders = riders.filter((rider) => String(rider.userId) !== String(assigned.deliveryPartner));
      }
    }
    return assignedCount;
  } finally {
    sweepRunning = false;
  }
};
