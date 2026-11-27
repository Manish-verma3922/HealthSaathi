// Display names shared by the lab test pages.
export const CATEGORY_LABELS = {
  blood: "Blood",
  diabetes: "Diabetes",
  thyroid: "Thyroid",
  liver: "Liver",
  kidney: "Kidney",
  heart: "Heart",
  vitamin: "Vitamins",
  hormone: "Hormones",
  infection: "Fever & infection",
  urine: "Urine",
  stool: "Stool",
  allergy: "Allergy",
  cancer: "Cancer screening",
  other: "Other",
};

export const SAMPLE_LABELS = {
  blood: "Blood",
  urine: "Urine",
  stool: "Stool",
  swab: "Swab",
  saliva: "Saliva",
  other: "Other",
};

// 6 → "6 hours", 36 → "1.5 days".
export const formatReportTime = (hours) => {
  if (!Number.isFinite(hours)) return "";
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.round((hours / 24) * 2) / 2;
  return `${days} day${days === 1 ? "" : "s"}`;
};

export const rupees = (amount) => `₹${Number(amount).toLocaleString("en-IN")}`;

export const LAB_STATUS_LABELS = {
  payment_pending: "Waiting for payment",
  pending: "Waiting for the lab",
  confirmed: "Confirmed",
  rescheduled: "Rescheduled",
  collector_assigned: "Collector assigned",
  sample_collected: "Sample collected",
  processing: "Testing in progress",
  report_ready: "Report ready",
  completed: "Completed",
  sample_rejected: "Sample to be taken again",
  rejected: "Declined by lab",
  cancelled: "Cancelled",
};

export const formatSlot = (value) =>
  new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
