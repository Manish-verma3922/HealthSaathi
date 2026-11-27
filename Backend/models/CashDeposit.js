import mongoose from "mongoose";

// Cash a delivery partner handed over to Health Saathi (collected on cash-on-delivery orders),
// recorded by an admin when it is received. The opposite of a Payout.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amount: { type: Number, required: true, min: 1, max: 10_000_000 },
    // UPI / bank reference, or "cash at office".
    reference: { type: String, default: "", trim: true, maxlength: 100 },
    note: { type: String, default: "", trim: true, maxlength: 300 },
    receivedAt: { type: Date, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export default mongoose.model("CashDeposit", schema);
