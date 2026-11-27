// Paying the consultation fee for online consultations through Razorpay.
// [payment_pending →] requested → confirmed → completed. The doctor sees the request
// only once it is paid; rejected, cancelled or unanswered paid requests are refunded.
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import { createPaymentOrder, isOnlinePaymentEnabled, publicKeyId } from "./razorpay.js";
import { refundIfPaid } from "./payments.js";
import { INSTANT_REPLY_MS, isAvailableNow } from "./instant.js";
import { inBackground, notify, notifyAppointmentRequested, notifyInstantRequest } from "./notify.js";

// How long the patient has to pay before a booked slot is released.
export const APPOINTMENT_PAYMENT_WINDOW_MS = 15 * 60 * 1000;
// "Consult now" needs the doctor to still be online, so its payment window is shorter.
export const INSTANT_PAYMENT_WINDOW_MS = 10 * 60 * 1000;

// Online consultations with a fee are paid in advance when Razorpay is set up.
// In-person visits (and free or no-Razorpay setups) are paid to the doctor directly.
export const needsOnlinePayment = (consultationMode, fee) =>
  consultationMode === "online" && fee > 0 && isOnlinePaymentEnabled();

// What the browser needs to open Razorpay Checkout for a pending consultation.
export const appointmentCheckout = (appointment, user) => ({
  keyId: publicKeyId(),
  razorpayOrderId: appointment.payment.razorpayOrderId,
  amount: Math.round(appointment.fee * 100),
  currency: "INR",
  expiresAt: appointment.payment.expiresAt,
  prefill: { name: user.fullName, email: user.email, contact: user.mobile },
});

// Creates the Razorpay order for a payment_pending appointment. If Razorpay fails,
// the appointment is cancelled (freeing the slot) and the error is rethrown.
export const startAppointmentPayment = async (appointment) => {
  try {
    const razorpayOrder = await createPaymentOrder({
      amount: appointment.fee,
      receipt: `appt_${appointment._id}`,
      notes: { appointmentId: String(appointment._id) },
    });
    appointment.payment.razorpayOrderId = razorpayOrder.id;
    await appointment.save();
    return appointment;
  } catch (error) {
    appointment.status = "cancelled";
    appointment.statusReason = "Online payment could not be started.";
    await appointment.save();
    throw error;
  }
};

const sendToDoctor = async (appointment) => {
  const withPatient = await appointment.populate("patient", "fullName");
  const holder = withPatient.patient?.fullName ?? "A patient";
  const patientName = appointment.patientName && appointment.patientName !== holder ? `${holder} (for ${appointment.patientName})` : holder;
  inBackground(appointment.isInstant
    ? notifyInstantRequest(appointment, patientName)
    : notifyAppointmentRequested(appointment, patientName));
};

// Marks the appointment behind a Razorpay order as paid and sends it to the doctor.
// Safe to call twice (checkout callback and webhook): only a pending appointment changes.
// Returns the updated appointment, or null if it was no longer waiting for payment.
export const markAppointmentPaid = async (razorpayOrderId, razorpayPaymentId) => {
  const now = new Date();
  const pending = await Appointment.findOne({ "payment.razorpayOrderId": razorpayOrderId, status: "payment_pending" })
    .select("isInstant").lean();
  const paid = pending && await Appointment.findOneAndUpdate(
    { _id: pending._id, status: "payment_pending" },
    {
      $set: {
        status: "requested",
        paymentStatus: "paid",
        "payment.razorpayPaymentId": razorpayPaymentId,
        "payment.paidAt": now,
        // An instant request starts its reply window only once it is paid.
        ...(pending.isInstant && { scheduledAt: now, requestExpiresAt: new Date(now.getTime() + INSTANT_REPLY_MS) }),
      },
      $unset: { "payment.expiresAt": "" },
    },
    { returnDocument: "after" },
  );
  if (paid) {
    // The doctor may have gone offline while the patient was paying.
    if (paid.isInstant && !isAvailableNow(await DoctorProfile.findById(paid.doctor).lean())) {
      paid.status = "cancelled";
      paid.statusReason = "The doctor went offline before your payment finished. Your payment is being refunded.";
      await paid.save();
      await refundIfPaid(paid);
      return paid;
    }
    await sendToDoctor(paid);
    return paid;
  }

  // Money arrived for an appointment that already expired or was cancelled: send it back.
  const stale = await Appointment.findOne({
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

// Releases slots whose consultation fee was not paid in time.
export const expireUnpaidAppointments = async () => {
  const expired = await Appointment.find({ status: "payment_pending", "payment.expiresAt": { $lt: new Date() } })
    .select("_id patient isInstant")
    .limit(200)
    .lean();
  for (const appointment of expired) {
    const { modifiedCount } = await Appointment.updateOne(
      { _id: appointment._id, status: "payment_pending" },
      { $set: { status: "cancelled", statusReason: "Payment was not completed in time, so the slot was released." } },
    );
    if (modifiedCount && !appointment.isInstant) {
      await notify(appointment.patient, {
        type: "appointment.cancelled",
        title: "Appointment not booked",
        body: "The consultation fee was not paid in time, so the slot was released. You can book again.",
        link: "/doctors",
      });
    }
  }
  return expired.length;
};
