// When a booking has a payment receipt. Matches the rules on the server.
const PAID_ONLINE = new Set(["paid", "refund_pending", "refunded", "refund_failed"]);
const LAB_PAID_IN_CASH = new Set(["sample_collected", "processing", "report_ready", "completed"]);

export const labHasReceipt = (booking) => booking.paymentMethod === "online"
  ? PAID_ONLINE.has(booking.paymentStatus)
  : LAB_PAID_IN_CASH.has(booking.status);

export const appointmentHasReceipt = (appointment) => appointment.paymentMethod === "online"
  ? PAID_ONLINE.has(appointment.paymentStatus)
  : appointment.status === "completed";

export const homeCareHasReceipt = (booking) => booking.status === "completed";
