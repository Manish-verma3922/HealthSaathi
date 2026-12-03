// Complaints about delivered medicine orders: the patient reports a problem within
// ORDER_ISSUE_WINDOW_HOURS of delivery, an admin checks it and refunds (fully or partly) or closes it.
import mongoose from "mongoose";
import Order, { ISSUE_TYPES } from "../models/Order.js";
import Pharmacy from "../models/Pharmacy.js";
import User from "../models/User.js";
import { refundPayment } from "../utils/razorpay.js";
import { inBackground, notify } from "../utils/notify.js";

const issueWindowHours = () => Math.max(1, Number(process.env.ORDER_ISSUE_WINDOW_HOURS || 48));

export const ISSUE_LABELS = {
  wrong_item: "Wrong medicine delivered",
  damaged: "Damaged or leaking pack",
  missing_item: "Item missing from the order",
  expired: "Expired or near-expiry medicine",
  other: "Other problem",
};

// Patient: POST /api/orders/:orderId/issue { type, details }
export const reportOrderIssue = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) return res.status(400).json({ message: "Order identifier is invalid." });
    const { type, details } = req.body || {};
    if (!ISSUE_TYPES.includes(type)) return res.status(400).json({ message: "Choose what went wrong with the order." });
    const text = typeof details === "string" ? details.trim() : "";
    if (text.length < 10 || text.length > 1000) {
      return res.status(400).json({ message: "Describe the problem in 10 to 1000 characters." });
    }
    const order = await Order.findOne({ _id: req.params.orderId, customer: req.user._id });
    if (!order) return res.status(404).json({ message: "Order was not found." });
    if (order.status !== "delivered" || !order.deliveredAt) {
      return res.status(409).json({ message: "You can report a problem once the order is delivered." });
    }
    if (order.issue?.status) return res.status(409).json({ message: "A problem was already reported for this order." });
    if (Date.now() - order.deliveredAt.getTime() > issueWindowHours() * 60 * 60 * 1000) {
      return res.status(409).json({ message: `Problems can be reported within ${issueWindowHours()} hours of delivery. Please contact support.` });
    }
    order.issue = { type, details: text, status: "open", raisedAt: new Date() };
    await order.save();

    const [admins, pharmacy] = await Promise.all([
      User.find({ role: "admin", isActive: true }).select("_id").lean(),
      Pharmacy.findById(order.pharmacy).select("owner").lean(),
    ]);
    const orderNo = String(order._id).slice(-8).toUpperCase();
    inBackground(notify(admins.map((admin) => admin._id), {
      type: "order.issue",
      title: `Problem reported on order ${orderNo}`,
      body: `${ISSUE_LABELS[type]}: ${text.slice(0, 150)}`,
      link: "/admin",
    }));
    if (pharmacy?.owner) {
      inBackground(notify(pharmacy.owner, {
        type: "order.issue",
        title: `Customer reported a problem on order ${orderNo}`,
        body: ISSUE_LABELS[type],
        link: "/store/orders",
      }));
    }
    return res.status(201).json({ message: "Thanks for telling us. Our team will check and reply within 24 hours.", issue: order.issue });
  } catch (error) {
    return next(error);
  }
};

// Admin: GET /api/admin/order-issues?status=open
export const listOrderIssues = async (req, res, next) => {
  try {
    const status = typeof req.query.status === "string" && req.query.status ? req.query.status : undefined;
    const orders = await Order.find(status ? { "issue.status": status } : { "issue.status": { $exists: true } })
      .select("items subtotal deliveryFee total paymentMethod paymentStatus issue deliveredAt createdAt patientName")
      .populate("customer", "fullName email mobile")
      .populate("pharmacy", "name phone")
      .sort({ "issue.raisedAt": -1 })
      .limit(200)
      .lean();
    return res.json({ count: orders.length, orders });
  } catch (error) {
    return next(error);
  }
};

// Admin: PATCH /api/admin/order-issues/:orderId { action: "refund" | "resolve" | "reject", amount?, note }
export const resolveOrderIssue = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) return res.status(400).json({ message: "Order identifier is invalid." });
    const { action, amount, note } = req.body || {};
    if (!["refund", "resolve", "reject"].includes(action)) {
      return res.status(400).json({ message: "Choose refund, resolve or reject." });
    }
    const resolutionNote = typeof note === "string" ? note.trim().slice(0, 500) : "";
    if (action !== "refund" && resolutionNote.length < 3) {
      return res.status(400).json({ message: "Write a short note for the customer." });
    }
    const order = await Order.findById(req.params.orderId);
    if (!order?.issue?.status) return res.status(404).json({ message: "No problem was reported for this order." });
    if (order.issue.status !== "open") return res.status(409).json({ message: "This problem has already been handled." });

    let body;
    if (action === "refund") {
      const paid = order.total ?? order.subtotal;
      const refundAmount = Number(amount ?? paid);
      if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > paid) {
        return res.status(400).json({ message: `Refund between ₹1 and ₹${paid}.` });
      }
      const rounded = Math.round(refundAmount * 100) / 100;
      if (order.paymentMethod === "online" && order.paymentStatus === "paid" && order.payment?.razorpayPaymentId) {
        try {
          const refund = await refundPayment(order.payment.razorpayPaymentId, rounded);
          order.issue.refundMethod = "razorpay";
          order.issue.refundId = refund.id;
          if (rounded >= paid) order.paymentStatus = refund.status === "processed" ? "refunded" : "refund_pending";
        } catch (error) {
          return res.status(502).json({ message: `Razorpay could not start the refund: ${error.message}` });
        }
      } else {
        // Cash orders: support pays the customer back (UPI / bank) and records it here.
        order.issue.refundMethod = "manual";
      }
      order.issue.refundAmount = rounded;
      body = `We refunded ₹${rounded}${order.issue.refundMethod === "razorpay" ? " to your original payment method (3–7 working days)" : ". Our support team will send it to you"}.`;
    } else {
      body = resolutionNote;
    }
    order.issue.status = action === "refund" ? "refunded" : action === "resolve" ? "resolved" : "rejected";
    order.issue.resolvedAt = new Date();
    order.issue.resolutionNote = resolutionNote || body;
    await order.save();

    inBackground(notify(order.customer, {
      type: "order.issue_resolved",
      title: `Update on your order ${String(order._id).slice(-8).toUpperCase()}`,
      body: resolutionNote && action === "refund" ? `${body} ${resolutionNote}` : body,
      link: "/my-orders",
      email: true,
    }));
    return res.json({ message: "Customer has been updated.", issue: order.issue });
  } catch (error) {
    return next(error);
  }
};
