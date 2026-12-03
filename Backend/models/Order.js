import mongoose from "mongoose";

const pointSchema = {
  latitude: { type: Number, min: -90, max: 90 },
  longitude: { type: Number, min: -180, max: 180 },
};

// [payment_pending →] requested → accepted (store) → assigned (nearest free rider, automatically) → picked_up → delivered.
// Online-paid orders start in payment_pending and reach the store only once paid.
// A store may reject a requested order; a patient may cancel it before acceptance.
export const ORDER_STATUSES = ["payment_pending", "requested", "accepted", "assigned", "picked_up", "delivered", "rejected", "cancelled"];
export const PAYMENT_STATUSES = ["unpaid", "paid", "refund_pending", "refunded", "refund_failed"];
// A problem the patient reports after delivery (wrong or damaged medicine, missing item…).
export const ISSUE_TYPES = ["wrong_item", "damaged", "missing_item", "expired", "other"];
export const ISSUE_STATUSES = ["open", "refunded", "resolved", "rejected"];

const schema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Ordered for a family member of the account holder (empty = the account holder).
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    patientName: { type: String, trim: true, maxlength: 120, default: "" },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
    deliveryPartner: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    // Riders who declined this order are not auto-assigned to it again.
    declinedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    items: [{
      medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true },
      name: { type: String, required: true },
      quantity: { type: Number, required: true, min: 1, max: 20 },
      unitPrice: { type: Number, required: true, min: 0 },
      lineTotal: { type: Number, required: true, min: 0 },
      // GST included in unitPrice, copied from the medicine when the order was placed.
      gstRate: { type: Number, min: 0, max: 28, default: 12 },
    }],
    // Medicines only; the pharmacy's sale.
    subtotal: { type: Number, required: true, min: 0 },
    // Charged to the customer for delivery (0 when free).
    deliveryFee: { type: Number, min: 0, default: 0 },
    // Coupon discount and wallet money used; total = subtotal + deliveryFee − discount − walletUsed.
    couponCode: { type: String, default: "" },
    discount: { type: Number, min: 0, default: 0 },
    walletUsed: { type: Number, min: 0, default: 0 },
    total: { type: Number, min: 0 },
    delivery: {
      mode: { type: String, enum: ["address", "station"], required: true },
      address: { type: String, trim: true, maxlength: 500 },
      stationId: { type: String, trim: true },
      trainNumber: { type: String, trim: true, maxlength: 20 },
      coachNumber: { type: String, trim: true, maxlength: 20 },
      trainArrival: Date,
      // Where the parcel is handed over: the patient's pin or the station.
      destination: pointSchema,
    },
    status: { type: String, enum: ORDER_STATUSES, default: "requested", index: true },
    // Required when any item needs a prescription; the pharmacist reviews it before accepting.
    prescription: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription" },
    prescriptionReview: {
      status: { type: String, enum: ["pending", "approved", "rejected"] },
      reviewedAt: Date,
    },
    // Shown only to the patient; the delivery partner must enter it to finish.
    deliveryCode: { type: String, select: false },
    rejectionReason: { type: String, trim: true, maxlength: 300 },
    acceptedAt: Date,
    assignedAt: Date,
    pickedUpAt: Date,
    deliveredAt: Date,
    paymentMethod: { type: String, enum: ["cod", "online"], default: "cod" },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "unpaid" },
    payment: {
      razorpayOrderId: { type: String, index: true, sparse: true },
      razorpayPaymentId: String,
      refundId: String,
      paidAt: Date,
      // For cash on delivery: the rider confirmed collecting the amount.
      cashCollectedAt: Date,
      expiresAt: Date,
    },
    issue: {
      type: { type: String, enum: ISSUE_TYPES },
      details: { type: String, trim: true, maxlength: 1000 },
      status: { type: String, enum: ISSUE_STATUSES },
      raisedAt: Date,
      resolvedAt: Date,
      resolutionNote: { type: String, trim: true, maxlength: 500 },
      refundAmount: { type: Number, min: 0 },
      // "razorpay" (refunded to the card/UPI used) or "manual" (cash orders: paid back by support).
      refundMethod: { type: String, enum: ["razorpay", "manual"] },
      refundId: String,
    },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

schema.index({ "issue.status": 1, "issue.raisedAt": -1 }, { sparse: true });

export default mongoose.model("Order", schema);
