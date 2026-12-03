import mongoose from "mongoose";
import Coupon from "../models/Coupon.js";
import CouponRedemption from "../models/CouponRedemption.js";
import { checkCoupon, normaliseCode } from "../utils/coupons.js";

const PUBLIC_FIELDS = "code description type value maxDiscount minOrder validUntil firstOrderOnly";

// Patient: POST /api/coupons/check { code, subtotal } → the discount it would give.
export const checkCouponCode = async (req, res, next) => {
  try {
    const subtotal = Number(req.body?.subtotal);
    if (!Number.isFinite(subtotal) || subtotal <= 0) return res.status(400).json({ message: "Add medicines to your cart first." });
    const result = await checkCoupon({ code: req.body?.code, userId: req.user._id, subtotal });
    if (result.error) return res.status(422).json({ message: result.error });
    return res.json({
      message: `Coupon applied: you save ₹${result.discount}.`,
      coupon: { code: result.coupon.code, description: result.coupon.description },
      discount: result.discount,
    });
  } catch (error) {
    return next(error);
  }
};

// Anyone: GET /api/coupons → offers that are live right now (shown on the cart and home page).
export const listOffers = async (_req, res, next) => {
  try {
    const now = new Date();
    const coupons = await Coupon.find({
      isActive: true,
      $and: [
        { $or: [{ validFrom: null }, { validFrom: { $lte: now } }] },
        { $or: [{ validUntil: null }, { validUntil: { $gte: now } }] },
        { $or: [{ usageLimit: 0 }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }] },
      ],
    }).select(PUBLIC_FIELDS).sort({ createdAt: -1 }).limit(20).lean();
    return res.json({ count: coupons.length, coupons });
  } catch (error) {
    return next(error);
  }
};

const readCoupon = (body, { partial }) => {
  const update = {};
  if (!partial || body.code !== undefined) {
    const code = normaliseCode(body.code);
    if (!/^[A-Z0-9]{3,20}$/.test(code)) return { error: "Code must be 3–20 letters or numbers." };
    update.code = code;
  }
  if (!partial || body.type !== undefined) {
    if (!["percent", "flat"].includes(body.type)) return { error: "Choose percent or flat discount." };
    update.type = body.type;
  }
  if (!partial || body.value !== undefined) {
    const value = Number(body.value);
    const type = update.type ?? body.type;
    if (!Number.isFinite(value) || value < 1 || (type === "percent" && value > 90)) return { error: "Discount must be 1–90% or at least ₹1." };
    update.value = value;
  }
  for (const field of ["maxDiscount", "minOrder", "usageLimit"]) {
    if (body[field] === undefined || body[field] === "") continue;
    const value = Number(body[field]);
    if (!Number.isFinite(value) || value < 0) return { error: `${field} must be 0 or more.` };
    update[field] = field === "usageLimit" ? Math.floor(value) : value;
  }
  if (body.perUserLimit !== undefined && body.perUserLimit !== "") {
    const value = Math.floor(Number(body.perUserLimit));
    if (!Number.isFinite(value) || value < 1) return { error: "Uses per customer must be at least 1." };
    update.perUserLimit = value;
  }
  for (const field of ["validFrom", "validUntil"]) {
    if (body[field] === undefined) continue;
    if (!body[field]) { update[field] = null; continue; }
    const date = new Date(body[field]);
    if (Number.isNaN(date.getTime())) return { error: `${field} is not a valid date.` };
    update[field] = date;
  }
  if (update.validFrom && update.validUntil && update.validUntil <= update.validFrom) return { error: "The end date must be after the start date." };
  if (typeof body.description === "string") update.description = body.description.trim().slice(0, 200);
  for (const field of ["firstOrderOnly", "isActive"]) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "boolean") return { error: `${field} must be true or false.` };
    update[field] = body[field];
  }
  return { update };
};

// Admin: list with how often each was used.
export const adminListCoupons = async (_req, res, next) => {
  try {
    const coupons = await Coupon.find().sort({ isActive: -1, createdAt: -1 }).limit(200).lean();
    const totals = await CouponRedemption.aggregate([{ $group: { _id: "$coupon", discount: { $sum: "$amount" } } }]);
    const byCoupon = new Map(totals.map((row) => [String(row._id), row.discount]));
    return res.json({ count: coupons.length, coupons: coupons.map((coupon) => ({ ...coupon, totalDiscount: byCoupon.get(String(coupon._id)) ?? 0 })) });
  } catch (error) {
    return next(error);
  }
};

export const adminCreateCoupon = async (req, res, next) => {
  try {
    const { update, error } = readCoupon(req.body || {}, { partial: false });
    if (error) return res.status(400).json({ message: error });
    if (await Coupon.exists({ code: update.code })) return res.status(409).json({ message: "A coupon with this code already exists." });
    const coupon = await Coupon.create({ ...update, createdBy: req.user._id });
    return res.status(201).json({ message: `Coupon ${coupon.code} created.`, coupon });
  } catch (error) {
    return next(error);
  }
};

export const adminUpdateCoupon = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.couponId)) return res.status(400).json({ message: "Coupon identifier is invalid." });
    const { update, error } = readCoupon(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ message: error });
    delete update.code; // the code never changes once customers may have it
    const coupon = await Coupon.findByIdAndUpdate(req.params.couponId, { $set: update }, { returnDocument: "after", runValidators: true });
    if (!coupon) return res.status(404).json({ message: "Coupon was not found." });
    return res.json({ message: "Coupon updated.", coupon });
  } catch (error) {
    return next(error);
  }
};
