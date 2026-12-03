import mongoose from "mongoose";

// Health Saathi wallet: money in (+) such as referral rewards and refunds, money out (−) when
// it pays part of an order. The balance is the sum of a user's transactions.
export const WALLET_TYPES = ["referral_reward", "referral_welcome", "order_payment", "order_refund", "admin_credit", "admin_debit"];

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amount: { type: Number, required: true },
    type: { type: String, enum: WALLET_TYPES, required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
    note: { type: String, default: "", trim: true, maxlength: 200 },
    // Stops the same credit or debit being recorded twice (e.g. "order:<id>:refund").
    key: { type: String, required: true, unique: true },
  },
  { timestamps: true },
);

export default mongoose.model("WalletTransaction", schema);
