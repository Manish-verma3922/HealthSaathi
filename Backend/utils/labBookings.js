// Lab test bookings: slots with capacity, home collection charges, notifications and payments.
import LabBooking from "../models/LabBooking.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import { distanceFrom } from "./geo.js";
import { createPaymentOrder, isOnlinePaymentEnabled, publicKeyId, refundPayment } from "./razorpay.js";
import { inBackground, notify } from "./notify.js";
import { istDateOf, slotsForDate } from "./slots.js";

export const LAB_PAYMENT_WINDOW_MS = 30 * 60 * 1000;
// Bookings that hold a place in a slot.
const HOLDING_STATUSES = ["payment_pending", "pending", "confirmed", "rescheduled", "collector_assigned"];
const BOOKING_WINDOW_DAYS = 14;
// Slots starting sooner than this cannot be booked (time to plan the collection).
const MIN_NOTICE_MS = 60 * 60 * 1000;

export const shortRef = (booking) => String(booking._id).slice(-6).toUpperCase();

// Open slots of a lab on an IST date, each with how many places are left.
export const labSlots = async (lab, dateText) => {
  const starts = slotsForDate(lab.availability, dateText);
  if (!starts.length) return [];
  const capacity = lab.availability?.slotCapacity ?? 3;
  const taken = await LabBooking.aggregate([
    { $match: { lab: lab._id, status: { $in: HOLDING_STATUSES }, scheduledAt: { $in: starts } } },
    { $group: { _id: "$scheduledAt", count: { $sum: 1 } } },
  ]);
  const used = new Map(taken.map((row) => [row._id.getTime(), row.count]));
  const earliest = Date.now() + MIN_NOTICE_MS;
  return starts.map((start) => {
    const left = Math.max(0, capacity - (used.get(start.getTime()) ?? 0));
    return { startsAt: start, placesLeft: left, isAvailable: left > 0 && start.getTime() >= earliest };
  });
};

export const isBookableSlot = async (lab, moment) => {
  if (!(moment instanceof Date) || Number.isNaN(moment.getTime())) return false;
  if (moment.getTime() > Date.now() + BOOKING_WINDOW_DAYS * 86_400_000) return false;
  const slot = (await labSlots(lab, istDateOf(moment))).find((item) => item.startsAt.getTime() === moment.getTime());
  return Boolean(slot?.isAvailable);
};

// Home collection fee: base + per km from the lab, or an error if the address is too far.
export const collectionCharge = (lab, point) => {
  const settings = lab.homeCollection ?? {};
  if (!settings.isAvailable) return { error: "This lab does not offer home collection. Choose a lab visit." };
  const distance = distanceFrom(point, lab);
  if (distance === null) return { error: "Pin your address on the map for home collection." };
  if (distance > (settings.radiusKm ?? 8)) return { error: `This lab collects samples within ${settings.radiusKm} km. Choose a lab visit or a nearer lab.` };
  return { charge: Math.round((settings.baseCharge ?? 0) + (settings.perKmCharge ?? 0) * distance), distance };
};

export const needsLabOnlinePayment = (paymentMethod) => paymentMethod === "online" && isOnlinePaymentEnabled();

export const labCheckout = (booking, user) => ({
  keyId: publicKeyId(),
  razorpayOrderId: booking.payment.razorpayOrderId,
  amount: Math.round(booking.total * 100),
  currency: "INR",
  expiresAt: booking.payment.expiresAt,
  prefill: { name: user.fullName, email: user.email, contact: user.mobile },
});

export const startLabPayment = async (booking) => {
  try {
    const order = await createPaymentOrder({ amount: booking.total, receipt: `lab_${booking._id}`, notes: { labBookingId: String(booking._id) } });
    booking.payment.razorpayOrderId = order.id;
    booking.payment.expiresAt = new Date(Date.now() + LAB_PAYMENT_WINDOW_MS);
    await booking.save();
    return booking;
  } catch (error) {
    booking.status = "cancelled";
    booking.reason = "Online payment could not be started.";
    await booking.save();
    throw error;
  }
};

const labOwner = async (labId) => (await LabPartnerProfile.findById(labId).select("user").lean())?.user;

export const notifyLabOfBooking = async (booking) => {
  await notify(await labOwner(booking.lab), {
    type: "lab.booking",
    title: `New test booking #${shortRef(booking)}`,
    body: `${booking.patientName} · ${booking.items.map((item) => item.name).join(", ")} · ${booking.collectionType === "home" ? "Home collection" : "Lab visit"}`,
    link: "/lab/dashboard",
  });
};

const PATIENT_MESSAGES = {
  confirmed: ["Lab booking confirmed", "The lab confirmed your booking."],
  rejected: ["Lab booking declined", "The lab could not take this booking."],
  collector_assigned: ["Sample collector assigned", "A collector will come to your address at the booked time."],
  sample_collected: ["Sample collected", "Your sample reached the lab."],
  processing: ["Tests in progress", "The lab is testing your sample."],
  report_ready: ["Your lab report is ready", "Download it from Health Saathi."],
  sample_rejected: ["Sample needs to be taken again", "The lab could not use the sample. They will contact you to reschedule."],
  rescheduled: ["Lab booking rescheduled", "The lab moved your booking to a new time."],
  completed: ["Lab booking completed", "Thank you for testing with Health Saathi."],
  cancelled: ["Lab booking cancelled", "Your lab booking was cancelled."],
};

export const notifyPatientOfLabStatus = async (booking, extra = "") => {
  const [title, body] = PATIENT_MESSAGES[booking.status] ?? [];
  if (!title) return;
  await notify(booking.patient, {
    type: `lab.${booking.status}`,
    title: `${title} · #${shortRef(booking)}`,
    body: [body, extra].filter(Boolean).join(" "),
    link: `/lab-bookings/${booking._id}`,
    email: ["report_ready", "rejected", "sample_rejected"].includes(booking.status),
  });
};

export const notifyLabOfCancel = async (booking) => {
  await notify(await labOwner(booking.lab), {
    type: "lab.cancelled",
    title: `Booking #${shortRef(booking)} cancelled`,
    body: `${booking.patientName} cancelled the booking.`,
    link: "/lab/dashboard",
  });
};

export const refundLabIfPaid = async (booking) => {
  if (booking.paymentMethod !== "online" || booking.paymentStatus !== "paid" || !booking.payment?.razorpayPaymentId) return booking;
  try {
    const refund = await refundPayment(booking.payment.razorpayPaymentId, booking.total);
    booking.paymentStatus = refund.status === "processed" ? "refunded" : "refund_pending";
    booking.payment.refundId = refund.id;
  } catch (error) {
    console.error(`Refund failed for lab booking ${booking._id}:`, error.message);
    booking.paymentStatus = "refund_failed";
  }
  await booking.save();
  return booking;
};

// Checkout callback and webhook both land here; only a waiting booking changes.
export const markLabBookingPaid = async (razorpayOrderId, razorpayPaymentId) => {
  const paid = await LabBooking.findOneAndUpdate(
    { "payment.razorpayOrderId": razorpayOrderId, status: "payment_pending" },
    {
      $set: { status: "pending", paymentStatus: "paid", "payment.razorpayPaymentId": razorpayPaymentId, "payment.paidAt": new Date() },
      $unset: { "payment.expiresAt": "" },
      $push: { statusHistory: { status: "pending", note: "Paid online" } },
    },
    { returnDocument: "after" },
  );
  if (paid) {
    inBackground(notifyLabOfBooking(paid));
    return paid;
  }
  const stale = await LabBooking.findOne({ "payment.razorpayOrderId": razorpayOrderId, status: "cancelled", paymentStatus: "unpaid" });
  if (stale) {
    stale.paymentStatus = "paid";
    stale.payment.razorpayPaymentId = razorpayPaymentId;
    await stale.save();
    await refundLabIfPaid(stale);
  }
  return null;
};

export const expireUnpaidLabBookings = async () => {
  const result = await LabBooking.updateMany(
    { status: "payment_pending", "payment.expiresAt": { $lt: new Date() } },
    { $set: { status: "cancelled", reason: "Payment was not completed in time." }, $push: { statusHistory: { status: "cancelled", note: "Payment not completed" } } },
  );
  return result.modifiedCount;
};
