import Order from "../models/Order.js";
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

// Refunds an online order that was paid; cash orders and unpaid orders are left alone.
export const refundIfPaid = async (order) => {
  if (order.paymentMethod !== "online" || order.paymentStatus !== "paid" || !order.payment?.razorpayPaymentId) return order;
  try {
    const refund = await refundPayment(order.payment.razorpayPaymentId, order.subtotal);
    order.paymentStatus = refund.status === "processed" ? "refunded" : "refund_pending";
    order.payment.refundId = refund.id;
  } catch (error) {
    console.error(`Refund failed for order ${order._id}:`, error.message);
    order.paymentStatus = "refund_failed";
  }
  await order.save();
  return order;
};

// Cancels online orders whose payment window has passed and returns their stock.
export const expireUnpaidOrders = async () => {
  const expired = await Order.find({ status: "payment_pending", "payment.expiresAt": { $lt: new Date() } })
    .select("_id items")
    .limit(200)
    .lean();
  for (const order of expired) {
    const { modifiedCount } = await Order.updateOne(
      { _id: order._id, status: "payment_pending" },
      { $set: { status: "cancelled", rejectionReason: "Payment was not completed in time." } },
    );
    if (modifiedCount) await adjustStock(order.items, 1);
  }
  return expired.length;
};
