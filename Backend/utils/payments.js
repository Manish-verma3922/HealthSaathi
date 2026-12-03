import Order from "../models/Order.js";
import Prescription from "../models/Prescription.js";
import { releaseCoupon } from "./coupons.js";
import { refundWalletForOrder } from "./wallet.js";
import { refundPayment } from "./razorpay.js";
import { adjustStock } from "./stock.js";
import { inBackground, notifyNewOrder } from "./notify.js";

// How long a customer has to finish an online payment before the order is dropped.
export const PAYMENT_WINDOW_MS = 30 * 60 * 1000;

// Marks the order behind a Razorpay order as paid and releases it to the pharmacy.
// Safe to call twice (checkout callback and webhook): only a pending order changes.
// Returns the updated order, or null if it was no longer waiting for payment.
export const markOnlineOrderPaid = async (razorpayOrderId, razorpayPaymentId) => {
  const paid = await Order.findOneAndUpdate(
    { "payment.razorpayOrderId": razorpayOrderId, status: "payment_pending" },
    {
      $set: {
        status: "requested",
        paymentStatus: "paid",
        "payment.razorpayPaymentId": razorpayPaymentId,
        "payment.paidAt": new Date(),
      },
      $unset: { "payment.expiresAt": "" },
    },
    { returnDocument: "after" },
  );
  if (paid) {
    inBackground(notifyNewOrder(paid));
    return paid;
  }

  // Money arrived for an order that already expired or was cancelled: send it back.
  const stale = await Order.findOne({
    "payment.razorpayOrderId": razorpayOrderId,
    status: "cancelled",
    paymentStatus: "unpaid",
  });
  if (stale) {
    stale.paymentStatus = "paid";
    stale.payment.razorpayPaymentId = razorpayPaymentId;
    await stale.save();
    await refundIfPaid(stale);
  }
  return null;
};

// Refunds a paid online order or consultation; cash, direct and unpaid ones are left alone.
// Works for both Order (amount = total paid) and Appointment (amount = fee) documents.
export const refundIfPaid = async (record) => {
  if (record.paymentMethod !== "online" || record.paymentStatus !== "paid" || !record.payment?.razorpayPaymentId) return record;
  try {
    const refund = await refundPayment(record.payment.razorpayPaymentId, record.total ?? record.subtotal ?? record.fee);
    record.paymentStatus = refund.status === "processed" ? "refunded" : "refund_pending";
    record.payment.refundId = refund.id;
  } catch (error) {
    console.error(`Refund failed for ${record.constructor.modelName} ${record._id}:`, error.message);
    record.paymentStatus = "refund_failed";
  }
  await record.save();
  return record;
};

// A cancelled, rejected or unpaid order gives back its coupon use and wallet money.
export const releaseOrderExtras = async (order) => {
  if (order?.couponCode) await releaseCoupon(order._id);
  await refundWalletForOrder(order);
};

// A cancelled order gives its prescription's use back.
export const releasePrescriptionUse = async (prescriptionId) => {
  if (!prescriptionId) return;
  await Prescription.updateOne({ _id: prescriptionId, ordersPlaced: { $gt: 0 } }, { $inc: { ordersPlaced: -1 } });
};

// Cancels online orders whose payment window has passed and returns their stock.
export const expireUnpaidOrders = async () => {
  const expired = await Order.find({ status: "payment_pending", "payment.expiresAt": { $lt: new Date() } })
    .select("_id items prescription couponCode walletUsed customer")
    .limit(200)
    .lean();
  for (const order of expired) {
    const { modifiedCount } = await Order.updateOne(
      { _id: order._id, status: "payment_pending" },
      { $set: { status: "cancelled", rejectionReason: "Payment was not completed in time." } },
    );
    if (modifiedCount) {
      await adjustStock(order.items, 1);
      await releasePrescriptionUse(order.prescription);
      await releaseOrderExtras(order);
    }
  }
  return expired.length;
};
