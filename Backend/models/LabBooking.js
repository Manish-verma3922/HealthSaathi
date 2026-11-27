import mongoose from "mongoose";

// pending → confirmed (lab) → collector_assigned → sample_collected → processing → report_ready → completed.
// Lab visits skip collector_assigned. A lab may reject a sample (sample_rejected) or move the slot
// (rescheduled, then back to confirmed). The patient may cancel until the sample is collected.
export const LAB_BOOKING_STATUSES = [
  "payment_pending", "pending", "confirmed", "rescheduled", "collector_assigned", "sample_collected",
  "processing", "report_ready", "completed", "sample_rejected", "rejected", "cancelled",
];

export const LAB_BOOKING_TRANSITIONS = {
  payment_pending: ["pending", "cancelled"],
  pending: ["confirmed", "rejected", "cancelled"],
  confirmed: ["collector_assigned", "sample_collected", "rescheduled", "cancelled"],
  rescheduled: ["confirmed", "cancelled"],
  collector_assigned: ["sample_collected", "rescheduled", "cancelled"],
  sample_collected: ["processing", "sample_rejected"],
  processing: ["report_ready", "sample_rejected"],
  report_ready: ["completed"],
  sample_rejected: ["rescheduled", "cancelled"],
  completed: [],
  rejected: [],
  cancelled: [],
};

export const canMoveLabBooking = (from, to) => (LAB_BOOKING_TRANSITIONS[from] ?? []).includes(to);

const schema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Booked for a family member of the account holder (empty = the account holder).
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    patientName: { type: String, trim: true, maxlength: 120, default: "" },
    lab: { type: mongoose.Schema.Types.ObjectId, ref: "LabPartnerProfile", required: true, index: true },
    // Prices are copied at booking time so later price changes don't alter it.
    items: [{
      _id: false,
      test: { type: mongoose.Schema.Types.ObjectId, ref: "LabTest", required: true },
      name: { type: String, required: true },
      price: { type: Number, required: true, min: 0 },
    }],
    collectionType: { type: String, enum: ["home", "lab_visit"], required: true },
    scheduledAt: { type: Date, required: true, index: true },
    // Home collection only.
    address: { type: String, trim: true, maxlength: 500 },
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    testsTotal: { type: Number, required: true, min: 0 },
    collectionCharge: { type: Number, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    status: { type: String, enum: LAB_BOOKING_STATUSES, default: "pending", index: true },
    statusHistory: [{
      _id: false,
      status: { type: String, enum: LAB_BOOKING_STATUSES },
      at: { type: Date, default: Date.now },
      note: { type: String, trim: true, maxlength: 300 },
    }],
    collector: {
      name: { type: String, trim: true, maxlength: 120 },
      mobile: { type: String, trim: true, maxlength: 15 },
      assignedAt: Date,
    },
    sampleCollectedAt: Date,
    // The PDF report, stored in GridFS (bucket "lab_reports"). Released only by the lab.
    report: {
      fileId: mongoose.Schema.Types.ObjectId,
      fileName: String,
      mimeType: String,
      size: Number,
      uploadedAt: Date,
      verifiedBy: { type: String, trim: true, maxlength: 120 },
    },
    // The patient allows their doctors to see this report during consultations.
    sharedWithDoctors: { type: Boolean, default: false },
    patientNote: { type: String, trim: true, maxlength: 500 },
    reason: { type: String, trim: true, maxlength: 300 },
    paymentMethod: { type: String, enum: ["cod", "online"], default: "cod" },
    paymentStatus: { type: String, enum: ["unpaid", "paid", "refund_pending", "refunded", "refund_failed"], default: "unpaid" },
    payment: {
      razorpayOrderId: { type: String, index: true, sparse: true },
      razorpayPaymentId: String,
      refundId: String,
      paidAt: Date,
      expiresAt: Date,
    },
  },
  { timestamps: true },
);

export default mongoose.model("LabBooking", schema);
