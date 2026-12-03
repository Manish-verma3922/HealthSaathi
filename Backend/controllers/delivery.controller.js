import mongoose from "mongoose";
import { rewardReferralOnDelivery } from "../utils/wallet.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import Order from "../models/Order.js";
import { distanceFrom, getCoordinates } from "../utils/geo.js";
import { findServiceArea, publicArea } from "../utils/serviceArea.js";
import { buildTracking } from "../utils/tracking.js";
import { inBackground, notifyOrderDelivered, notifyOrderPickedUp, notifyRiderAssigned } from "../utils/notify.js";
import { assignWaitingOrders, autoAssignOrder } from "../utils/riderAssignment.js";
import { emitToRoom } from "../utils/realtime.js";
import { orderTotal } from "../utils/deliveryCharges.js";
import { riderCashFor } from "../utils/riderCash.js";

const cashLimitMessage = (cash) =>
  `You are holding ₹${cash.inHand} in collected cash (limit ₹${cash.limit}). Hand it over to Health Saathi to get cash orders again; prepaid orders still come to you.`;

// Look for waiting orders without slowing the rider's request down.
const assignInBackground = (options) => {
  assignWaitingOrders(options).catch((error) => console.error("Auto-assign failed:", error.message));
};

const PICKUP_RADIUS_KM = Number(process.env.DELIVERY_PICKUP_RADIUS_KM || 10);
const PHARMACY_FIELDS = "name address city phone latitude longitude";
const ACTIVE_STATUSES = ["assigned", "picked_up"];

const myProfile = (req) => DeliveryBoyProfile.findOne({ user: req.user._id });

const invalidOrderId = (req, res) => {
  if (mongoose.isValidObjectId(req.params.orderId)) return false;
  res.status(400).json({ message: "Order identifier is invalid." });
  return true;
};

const hasActiveDelivery = (req) =>
  Order.exists({ deliveryPartner: req.user._id, status: { $in: ACTIVE_STATUSES } });

export const getDeliveryStatus = async (req, res, next) => {
  try {
    const profile = await myProfile(req).select("isApproved isOnline currentLocation vehicleType vehicleNumber").lean();
    const [area, cash] = await Promise.all([findServiceArea(profile?.currentLocation), riderCashFor(req.user._id)]);
    return res.json({ profile, serviceArea: publicArea(area), cash, ...(cash.overLimit && { cashMessage: cashLimitMessage(cash) }) });
  } catch (error) {
    return next(error);
  }
};

export const setAvailability = async (req, res, next) => {
  try {
    if (typeof req.body?.isOnline !== "boolean") {
      return res.status(400).json({ message: "isOnline must be true or false." });
    }
    if (req.body.isOnline) {
      const profile = await myProfile(req).select("isApproved").lean();
      if (!profile?.isApproved) {
        return res.status(403).json({ message: "Your delivery partner account is waiting for verification by Health Saathi." });
      }
    }
    if (!req.body.isOnline && await hasActiveDelivery(req)) {
      return res.status(409).json({ message: "Finish your current delivery before going offline." });
    }
    const profile = await DeliveryBoyProfile.findOneAndUpdate(
      { user: req.user._id },
      { $set: { isOnline: req.body.isOnline } },
      { returnDocument: "after" },
    ).select("isOnline currentLocation").lean();
    if (req.body.isOnline) assignInBackground({ force: true });
    return res.json({ profile });
  } catch (error) {
    return next(error);
  }
};

export const updateLocation = async (req, res, next) => {
  try {
    const coordinates = getCoordinates(req.body || {});
    if (!coordinates) {
      return res.status(400).json({ message: "Provide valid latitude and longitude coordinates." });
    }
    await DeliveryBoyProfile.updateOne(
      { user: req.user._id },
      { $set: { currentLocation: { ...coordinates, updatedAt: new Date() } } },
    );
    // People tracking this rider's live deliveries see the new position at once.
    const active = await Order.find({ deliveryPartner: req.user._id, status: { $in: ["assigned", "picked_up"] } }).select("_id").lean();
    active.forEach((order) => emitToRoom("order", order._id, "order:location", { orderId: String(order._id) }));
    assignInBackground();
    return res.json({ message: "Location updated." });
  } catch (error) {
    return next(error);
  }
};

// Accepted orders without a partner whose pharmacy is close to the rider.
export const getAvailableOrders = async (req, res, next) => {
  try {
    const profile = await myProfile(req).lean();
    if (!profile?.isOnline) return res.json({ count: 0, orders: [], message: "Go online to see orders." });
    const here = profile.currentLocation;
    if (!Number.isFinite(here?.latitude)) {
      return res.json({ count: 0, orders: [], message: "Share your location to see nearby orders." });
    }
    const orders = await Order.find({ status: "accepted", deliveryPartner: null })
      .select("pharmacy items subtotal total deliveryFee paymentMethod delivery.mode delivery.destination delivery.trainArrival acceptedAt createdAt")
      .populate("pharmacy", PHARMACY_FIELDS)
      .sort({ acceptedAt: 1 })
      .limit(100)
      .lean();
    const cash = await riderCashFor(req.user._id);
    const nearby = orders
      .filter((order) => !(cash.overLimit && order.paymentMethod === "cod"))
      .map((order) => ({
        ...order,
        distanceToStore: distanceFrom(here, order.pharmacy),
        tripDistance: distanceFrom(order.pharmacy, order.delivery?.destination),
      }))
      .filter((order) => order.distanceToStore !== null && order.distanceToStore <= PICKUP_RADIUS_KM)
      .sort((first, second) => first.distanceToStore - second.distanceToStore);
    return res.json({ count: nearby.length, orders: nearby, ...(cash.overLimit && { message: cashLimitMessage(cash) }) });
  } catch (error) {
    return next(error);
  }
};

export const getMyDeliveries = async (req, res, next) => {
  try {
    const orders = await Order.find({ deliveryPartner: req.user._id })
      .populate("pharmacy", PHARMACY_FIELDS)
      .populate("customer", "fullName mobile")
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();
    return res.json({ count: orders.length, orders });
  } catch (error) {
    return next(error);
  }
};

export const acceptDelivery = async (req, res, next) => {
  try {
    if (invalidOrderId(req, res)) return undefined;
    const profile = await myProfile(req).lean();
    if (!profile?.isOnline || !Number.isFinite(profile.currentLocation?.latitude)) {
      return res.status(409).json({ message: "Go online and share your location before accepting orders." });
    }
    if (await hasActiveDelivery(req)) {
      return res.status(409).json({ message: "Finish your current delivery before taking another." });
    }
    const cash = await riderCashFor(req.user._id);
    if (cash.overLimit && await Order.exists({ _id: req.params.orderId, paymentMethod: "cod" })) {
      return res.status(409).json({ message: cashLimitMessage(cash) });
    }
    // The status and empty-partner conditions make sure only one rider wins the order.
    const order = await Order.findOneAndUpdate(
      { _id: req.params.orderId, status: "accepted", deliveryPartner: null },
      { $set: { deliveryPartner: req.user._id, status: "assigned", assignedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!order) return res.status(409).json({ message: "This order was already taken or is no longer available." });
    inBackground(notifyRiderAssigned(order, req.user.fullName));
    return res.json({ message: "Order assigned to you. Head to the pharmacy for pickup.", order });
  } catch (error) {
    return next(error);
  }
};

// A rider can hand back an order before picking it up; it goes to the next nearest rider.
export const declineDelivery = async (req, res, next) => {
  try {
    if (invalidOrderId(req, res)) return undefined;
    const order = await Order.findOneAndUpdate(
      { _id: req.params.orderId, deliveryPartner: req.user._id, status: "assigned" },
      {
        $set: { status: "accepted", deliveryPartner: null },
        $unset: { assignedAt: 1 },
        $addToSet: { declinedBy: req.user._id },
      },
      { returnDocument: "after" },
    );
    if (!order) return res.status(409).json({ message: "Only an assigned order you have not picked up yet can be declined." });
    autoAssignOrder(order._id).catch((error) => console.error("Auto-assign failed:", error.message));
    return res.json({ message: "Order declined. It will go to another delivery partner." });
  } catch (error) {
    return next(error);
  }
};

export const markPickedUp = async (req, res, next) => {
  try {
    if (invalidOrderId(req, res)) return undefined;
    const order = await Order.findOneAndUpdate(
      { _id: req.params.orderId, deliveryPartner: req.user._id, status: "assigned" },
      { $set: { status: "picked_up", pickedUpAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!order) return res.status(409).json({ message: "Only your assigned orders can be marked as picked up." });
    inBackground(notifyOrderPickedUp(order));
    return res.json({ message: "Pickup confirmed. Deliver to the customer.", order });
  } catch (error) {
    return next(error);
  }
};

export const markDelivered = async (req, res, next) => {
  try {
    if (invalidOrderId(req, res)) return undefined;
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    const order = await Order.findOne({ _id: req.params.orderId, deliveryPartner: req.user._id, status: "picked_up" })
      .select("+deliveryCode");
    if (!order) return res.status(409).json({ message: "Only your picked-up orders can be delivered." });
    if (!code || code !== order.deliveryCode) {
      return res.status(400).json({ message: "The delivery code is incorrect. Ask the customer for the 4-digit code." });
    }
    if (order.paymentMethod === "cod") {
      if (req.body?.cashCollected !== true) {
        return res.status(400).json({ message: `Collect ₹${orderTotal(order)} in cash and confirm it before completing the delivery.` });
      }
      order.paymentStatus = "paid";
      order.payment.paidAt = new Date();
      order.payment.cashCollectedAt = new Date();
    }
    order.status = "delivered";
    order.deliveredAt = new Date();
    await order.save();
    inBackground(notifyOrderDelivered(order));
    // Refer & earn: a referred customer's first delivered order rewards both people.
    inBackground(rewardReferralOnDelivery(order));
    assignInBackground({ force: true }); // this rider is free again
    return res.json({
      message: "Delivery completed.",
      order: { _id: order._id, status: order.status, deliveredAt: order.deliveredAt, paymentStatus: order.paymentStatus },
    });
  } catch (error) {
    return next(error);
  }
};

export const getDeliveryTracking = async (req, res, next) => {
  try {
    if (invalidOrderId(req, res)) return undefined;
    const order = await Order.findOne({
      _id: req.params.orderId,
      deliveryPartner: req.user._id,
      status: { $in: [...ACTIVE_STATUSES, "delivered"] },
    })
      .populate("pharmacy", PHARMACY_FIELDS)
      .populate("customer", "fullName mobile")
      .populate("deliveryPartner", "fullName mobile")
      .lean();
    if (!order) return res.status(404).json({ message: "Order was not found." });
    return res.json({ order, tracking: await buildTracking(order) });
  } catch (error) {
    return next(error);
  }
};
