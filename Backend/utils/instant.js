// "Consult now": instant online consultations with doctors who are available right now.
import Appointment from "../models/Appointment.js";
import { notify } from "./notify.js";
import { refundIfPaid } from "./payments.js";

// The doctor's dashboard checks in every ~15 s; after this long without it they look offline.
export const ONLINE_WINDOW_MS = 2 * 60 * 1000;
// How long the doctor has to accept an instant request.
export const INSTANT_REPLY_MS = 3 * 60 * 1000;

export const isAvailableNow = (doctor) =>
  Boolean(doctor?.instantAvailable && doctor.instantSeenAt && Date.now() - new Date(doctor.instantSeenAt).getTime() < ONLINE_WINDOW_MS);

// Replaces the raw availability fields with one public flag.
export const withAvailableNow = (doctor) => {
  const { instantAvailable: _available, instantSeenAt: _seen, ...rest } = doctor;
  return { ...rest, isAvailableNow: isAvailableNow(doctor) };
};

// Cancels instant requests the doctor did not answer in time, refunds any payment and tells the patient.
export const expireInstantRequests = async () => {
  const expired = await Appointment.find({ isInstant: true, status: "requested", requestExpiresAt: { $lte: new Date() } })
    .select("_id").limit(100).lean();
  for (const { _id } of expired) {
    const updated = await Appointment.findOneAndUpdate(
      { _id, status: "requested" },
      { $set: { status: "cancelled", statusReason: "The doctor did not respond in time. Please try another doctor or book a slot." } },
      { returnDocument: "after" },
    );
    if (!updated) continue;
    await refundIfPaid(updated);
    const refunded = updated.paymentStatus !== "unpaid";
    await notify(updated.patient, {
      type: "appointment.cancelled",
      title: "Doctor did not respond",
      body: `Your instant consultation request expired.${refunded ? ` Your payment of ₹${updated.fee} is being refunded.` : ""} Try another doctor who is online now.`,
      link: "/doctors",
    });
  }
  return expired.length;
};
