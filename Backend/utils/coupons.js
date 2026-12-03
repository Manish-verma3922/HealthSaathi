// Checking, applying and releasing coupon codes on medicine orders.
import Coupon from "../models/Coupon.js";
import CouponRedemption from "../models/CouponRedemption.js";
import Order from "../models/Order.js";

const money = (value) => Math.round(value * 100) / 100;
export const normaliseCode = (code) => (typeof code === "string" ? code.trim().toUpperCase().replace(/\s+/g, "") : "");

// What a coupon takes off a medicines subtotal.
export const discountFor = (coupon, subtotal) => {
  if (coupon.type === "flat") return money(Math.min(coupon.value, subtotal));
  const raw = (subtotal * Math.min(coupon.value, 90)) / 100;
  return money(Math.min(coupon.maxDiscount > 0 ? Math.min(raw, coupon.maxDiscount) : raw, subtotal));
};

// { coupon, discount } when `code` can be used by `userId` on this subtotal, otherwise { error }.
export const checkCoupon = async ({ code, userId, subtotal, now = new Date() }) => {
  const value = normaliseCode(code);
  if (!value) return { error: "Enter a coupon code." };
  const coupon = await Coupon.findOne({ code: value, isActive: true }).lean();
  if (!coupon) return { error: "This coupon code is not valid." };
  if (coupon.validFrom && coupon.validFrom > now) return { error: "This coupon is not active yet." };
  if (coupon.validUntil && coupon.validUntil < now) return { error: "This coupon has expired." };
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) return { error: "This coupon has been fully used." };
  if (subtotal < coupon.minOrder) return { error: `Add medicines worth ₹${money(coupon.minOrder - subtotal)} more to use this coupon.` };
  const used = await CouponRedemption.countDocuments({ coupon: coupon._id, user: userId });
  if (used >= coupon.perUserLimit) return { error: "You have already used this coupon." };
  if (coupon.firstOrderOnly) {
    const previous = await Order.exists({ customer: userId, status: { $nin: ["cancelled", "rejected"] } });
    if (previous) return { error: "This coupon is only for your first order." };
  }
  return { coupon, discount: discountFor(coupon, subtotal) };
};

// Records the use; fails (returns false) if the last use was taken a moment ago by someone else.
export const redeemCoupon = async ({ coupon, userId, orderId, amount }) => {
  const claimed = await Coupon.updateOne(
    { _id: coupon._id, ...(coupon.usageLimit > 0 && { usedCount: { $lt: coupon.usageLimit } }) },
    { $inc: { usedCount: 1 } },
  );
  if (!claimed.modifiedCount) return false;
  await CouponRedemption.create({ coupon: coupon._id, user: userId, order: orderId, amount });
  return true;
};

// Gives the use back when an order is cancelled, rejected or never paid.
export const releaseCoupon = async (orderId) => {
  const redemption = await CouponRedemption.findOneAndDelete({ order: orderId });
  if (redemption) await Coupon.updateOne({ _id: redemption.coupon, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
};
