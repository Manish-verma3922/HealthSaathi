import mongoose from "mongoose";

// Money Health Saathi paid out to a doctor, store or delivery partner (recorded by an admin).
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amount: { type: Number, required: true, min: 1, max: 10_000_000 },
    reference: { type: String, default: "", trim: true, maxlength: 100 },
    note: { type: String, default: "", trim: true, maxlength: 300 },
    paidAt: { type: Date, default: Date.now },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export default mongoose.model("Payout", schema);
