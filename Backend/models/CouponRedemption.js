import mongoose from "mongoose";

// One use of a coupon on an order. Removed again if that order is cancelled or rejected.
const schema = new mongoose.Schema(
  {
    coupon: { type: mongoose.Schema.Types.ObjectId, ref: "Coupon", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

export default mongoose.model("CouponRedemption", schema);
