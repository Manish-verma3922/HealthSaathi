import mongoose from "mongoose";

const pointSchema = {
  latitude: { type: Number, min: -90, max: 90 },
  longitude: { type: Number, min: -180, max: 180 },
};

// [payment_pending →] requested → accepted (store) → assigned (delivery partner) → picked_up → delivered.
// Online-paid orders start in payment_pending and reach the store only once paid.
// A store may reject a requested order; a patient may cancel it before acceptance.
export const ORDER_STATUSES = ["payment_pending", "requested", "accepted", "assigned", "picked_up", "delivered", "rejected", "cancelled"];
export const PAYMENT_STATUSES = ["unpaid", "paid", "refund_pending", "refunded", "refund_failed"];

const schema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
    deliveryPartner: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    items: [{
      medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true },
      name: { type: String, required: true },
      quantity: { type: Number, required: true, min: 1, max: 20 },
      unitPrice: { type: Number, required: true, min: 0 },
      lineTotal: { type: Number, required: true, min: 0 },
    }],
    subtotal: { type: Number, required: true, min: 0 },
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
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default mongoose.model("Order", schema);
