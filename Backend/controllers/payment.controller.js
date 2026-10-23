import { isOnlinePaymentEnabled, isValidWebhookSignature, publicKeyId } from "../utils/razorpay.js";
import { markOnlineOrderPaid } from "../utils/payments.js";
import Order from "../models/Order.js";

export const getPaymentConfig = (_req, res) =>
  res.json({
    methods: { cod: true, online: isOnlinePaymentEnabled() },
    razorpayKeyId: isOnlinePaymentEnabled() ? publicKeyId() : null,
  });

// Razorpay calls this directly, so a payment counts even if the customer's browser closes.
// The body arrives raw (see app.js) because the signature covers the exact bytes.
export const handleRazorpayWebhook = async (req, res, next) => {
  try {
    if (!Buffer.isBuffer(req.body) || !isValidWebhookSignature(req.body, req.get("x-razorpay-signature"))) {
      return res.status(400).json({ message: "Invalid webhook signature." });
    }
    const event = JSON.parse(req.body.toString("utf8"));
    const payment = event.payload?.payment?.entity;
    if (["payment.captured", "order.paid"].includes(event.event) && payment?.order_id) {
      await markOnlineOrderPaid(payment.order_id, payment.id);
    }
    const refund = event.payload?.refund?.entity;
    if (event.event === "refund.processed" && refund?.payment_id) {
      await Order.updateOne(
        { "payment.razorpayPaymentId": refund.payment_id, paymentStatus: { $in: ["refund_pending", "refund_failed"] } },
        { $set: { paymentStatus: "refunded", "payment.refundId": refund.id } },
      );
    }
    return res.json({ received: true });
  } catch (error) {
    return next(error);
  }
};
