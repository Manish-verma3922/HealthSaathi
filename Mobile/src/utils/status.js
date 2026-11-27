// Human labels and colour tones for every status the backend uses.
// tone: info | success | warning | danger | neutral
const table = {
  // Orders
  payment_pending: ["Payment pending", "warning"],
  requested: ["Requested", "info"],
  accepted: ["Accepted", "info"],
  assigned: ["Rider assigned", "info"],
  picked_up: ["Out for delivery", "info"],
  delivered: ["Delivered", "success"],
  rejected: ["Rejected", "danger"],
  cancelled: ["Cancelled", "neutral"],
  // Appointments
  confirmed: ["Confirmed", "success"],
  completed: ["Completed", "success"],
  // Lab bookings
  pending: ["Pending", "warning"],
  rescheduled: ["Rescheduled", "info"],
  collector_assigned: ["Collector assigned", "info"],
  sample_collected: ["Sample collected", "info"],
  processing: ["Processing", "info"],
  report_ready: ["Report ready", "success"],
  sample_rejected: ["Sample rejected", "danger"],
  // Ambulance
  searching: ["Finding ambulance", "warning"],
  arrived: ["Ambulance arrived", "info"],
  on_trip: ["On the way to hospital", "info"],
  no_ambulance: ["No ambulance found", "danger"],
  // Payments
  unpaid: ["Unpaid", "warning"],
  paid: ["Paid", "success"],
  refund_pending: ["Refund pending", "warning"],
  refunded: ["Refunded", "neutral"],
  refund_failed: ["Refund failed", "danger"],
};

export const statusLabel = (status) => table[status]?.[0] ?? String(status ?? "").replace(/_/g, " ");
export const statusTone = (status) => table[status]?.[1] ?? "neutral";

// Order progress shown as a timeline on the order screen.
export const ORDER_STEPS = ["requested", "accepted", "assigned", "picked_up", "delivered"];
export const LAB_STEPS = ["pending", "confirmed", "collector_assigned", "sample_collected", "processing", "report_ready", "completed"];
export const AMBULANCE_STEPS = ["searching", "accepted", "arrived", "on_trip", "completed"];

export const AMBULANCE_TYPES = [
  { value: "bls", label: "Basic (BLS)", description: "Oxygen, stretcher, first aid" },
  { value: "als", label: "Advanced (ALS)", description: "Cardiac monitor, ventilator, defibrillator" },
  { value: "patient_transport", label: "Patient transport", description: "Non-emergency transfer" },
  { value: "neonatal", label: "Neonatal", description: "Incubator for newborns" },
];
