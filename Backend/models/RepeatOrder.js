import mongoose from "mongoose";

// "Send me these BP / sugar medicines every 30 days." Made from a delivered order.
// Two days before each due date the patient is reminded and reorders in one tap
// (the order itself is placed by the patient, so prescriptions, stock and payment are checked as usual).
export const REPEAT_EVERY_DAYS = [15, 30, 45, 60, 90];

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sourceOrder: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true },
    pharmacyName: { type: String, default: "" },
    items: [{
      _id: false,
      medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true },
      name: { type: String, required: true },
      quantity: { type: Number, required: true, min: 1, max: 20 },
    }],
    everyDays: { type: Number, enum: REPEAT_EVERY_DAYS, required: true },
    // India-time date "YYYY-MM-DD" of the next refill.
    nextDueOn: { type: String, required: true, index: true },
    // The due date we last reminded about, so each refill is reminded once.
    remindedFor: { type: String, default: "" },
    lastReorderedAt: Date,
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

schema.index({ user: 1, sourceOrder: 1 }, { unique: true });

export default mongoose.model("RepeatOrder", schema);
