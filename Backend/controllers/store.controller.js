import mongoose from "mongoose";
import Order from "../models/Order.js";
import Pharmacy from "../models/Pharmacy.js";
import { adjustStock } from "../utils/stock.js";
import { autoAssignOrder } from "../utils/riderAssignment.js";
import { refundIfPaid, releaseOrderExtras, releasePrescriptionUse } from "../utils/payments.js";
import { inBackground, notifyOrderAccepted, notifyOrderRejected } from "../utils/notify.js";
import { buildTracking } from "../utils/tracking.js";

const PHARMACY_FIELDS = "name address city phone latitude longitude";

// Loads the pharmacy owned by the signed-in medical-store account.
export const loadMyPharmacy = async (req, res, next) => {
  try {
    const pharmacy = await Pharmacy.findOne({ owner: req.user._id }).lean();
    if (!pharmacy) {
      return res.status(404).json({
        message: "No pharmacy is linked to this account yet. It is linked once your store is verified.",
      });
    }
    req.pharmacy = pharmacy;
    return next();
  } catch (error) {
    return next(error);
  }
};

const storeOrders = (req, filter = {}) =>
  Order.find({ pharmacy: req.pharmacy._id, ...filter })
    .populate("customer", "fullName mobile")
    .populate("deliveryPartner", "fullName mobile");

export const getMyPharmacy = (req, res) => res.json({ pharmacy: req.pharmacy });

export const getStoreOrders = async (req, res, next) => {
  try {
    // Orders still waiting for online payment are not the pharmacy’s concern yet.
    const filter = typeof req.query.status === "string" && req.query.status
      ? { status: { $in: req.query.status.split(",").filter((status) => status !== "payment_pending") } }
      : { status: { $ne: "payment_pending" } };
    const orders = await storeOrders(req, filter).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ count: orders.length, orders });
  } catch (error) {
    return next(error);
  }
};

// Moves one of this pharmacy's orders out of `from`; responds and returns null if it cannot.
const transition = async (req, res, from, update) => {
  if (!mongoose.isValidObjectId(req.params.orderId)) {
    res.status(400).json({ message: "Order identifier is invalid." });
    return null;
  }
  const order = await Order.findOneAndUpdate(
    { _id: req.params.orderId, pharmacy: req.pharmacy._id, status: from },
    { $set: update },
    { returnDocument: "after" },
  ).populate("customer", "fullName mobile").populate("deliveryPartner", "fullName mobile");
  if (!order) {
    res.status(409).json({ message: `Only ${from} orders of your pharmacy can be updated this way.` });
    return null;
  }
  return order;
};

export const acceptStoreOrder = async (req, res, next) => {
  try {
    const now = new Date();
    const hasPrescription = mongoose.isValidObjectId(req.params.orderId) && await Order.exists({
      _id: req.params.orderId,
      pharmacy: req.pharmacy._id,
      prescription: { $exists: true },
    });
    // Accepting an order with a prescription records the pharmacist’s approval of it.
    const order = await transition(req, res, "requested", {
      status: "accepted",
      acceptedAt: now,
      ...(hasPrescription && { prescriptionReview: { status: "approved", reviewedAt: now } }),
    });
    if (!order) return undefined;
    inBackground(notifyOrderAccepted(order));
    // Hand the order straight to the nearest free delivery partner, if one is around.
    const assigned = await autoAssignOrder(order._id).catch((error) => {
      console.error("Auto-assign failed:", error.message);
      return null;
    });
    if (assigned) {
      return res.json({ message: "Order accepted and a delivery partner was assigned automatically.", order: assigned });
    }
    return res.json({
      message: "Order accepted. No delivery partner is free nearby right now — the next free one will be assigned automatically.",
      order,
    });
  } catch (error) {
    return next(error);
  }
};

export const rejectStoreOrder = async (req, res, next) => {
  try {
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 300) : "";
    const order = await transition(req, res, "requested", { status: "rejected", rejectionReason: reason });
    if (order?.prescription) {
      order.prescriptionReview = { status: "rejected", reviewedAt: new Date() };
      await order.save();
    }
    if (!order) return undefined;
    await adjustStock(order.items, 1);
    await releasePrescriptionUse(order.prescription);
    await releaseOrderExtras(order);
    await refundIfPaid(order);
    inBackground(notifyOrderRejected(order));
    return res.json({
      message: order.paymentMethod === "online" ? "Order rejected. Stock released and the customer refund started." : "Order rejected and stock released.",
      order,
    });
  } catch (error) {
    return next(error);
  }
};

export const getStoreOrderTracking = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(400).json({ message: "Order identifier is invalid." });
    }
    const order = await storeOrders(req, { _id: req.params.orderId })
      .populate("pharmacy", PHARMACY_FIELDS)
      .findOne()
      .lean();
    if (!order) return res.status(404).json({ message: "Order was not found." });
    return res.json({ order, tracking: await buildTracking(order) });
  } catch (error) {
    return next(error);
  }
};
