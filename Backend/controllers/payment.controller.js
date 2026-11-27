import { isOnlinePaymentEnabled, isValidWebhookSignature, publicKeyId } from "../utils/razorpay.js";
import { markOnlineOrderPaid } from "../utils/payments.js";
import { markAppointmentPaid } from "../utils/appointmentPayments.js";
import { deliveryCharges } from "../utils/deliveryCharges.js";
import Order from "../models/Order.js";
import Appointment from "../models/Appointment.js";
import LabBooking from "../models/LabBooking.js";
import AmbulanceBooking from "../models/AmbulanceBooking.js";
import { markLabBookingPaid } from "../utils/labBookings.js";
import { markAmbulancePaid } from "../utils/ambulance.js";

export const getPaymentConfig = (_req, res) =>
  res.json({
    methods: { cod: true, online: isOnlinePaymentEnabled() },
    razorpayKeyId: isOnlinePaymentEnabled() ? publicKeyId() : null,
    delivery: deliveryCharges(),
  });

// A Razorpay order belongs either to a medicine order or to a consultation.
const markPaid = async (razorpayOrderId, razorpayPaymentId) => {
  if (await Appointment.exists({ "payment.razorpayOrderId": razorpayOrderId })) {
    return markAppointmentPaid(razorpayOrderId, razorpayPaymentId);
  }
  if (await LabBooking.exists({ "payment.razorpayOrderId": razorpayOrderId })) {
    return markLabBookingPaid(razorpayOrderId, razorpayPaymentId);
  }
  if (await AmbulanceBooking.exists({ "payment.razorpayOrderId": razorpayOrderId })) {
    return markAmbulancePaid(razorpayOrderId, razorpayPaymentId);
  }
  return markOnlineOrderPaid(razorpayOrderId, razorpayPaymentId);
};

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
      await markPaid(payment.order_id, payment.id);
    }
    const refund = event.payload?.refund?.entity;
    if (event.event === "refund.processed" && refund?.payment_id) {
      const filter = { "payment.razorpayPaymentId": refund.payment_id, paymentStatus: { $in: ["refund_pending", "refund_failed"] } };
      const update = { $set: { paymentStatus: "refunded", "payment.refundId": refund.id } };
      await Promise.all([Order.updateOne(filter, update), Appointment.updateOne(filter, update), LabBooking.updateOne(filter, update)]);
    }
    return res.json({ received: true });
  } catch (error) {
    return next(error);
  }
};
