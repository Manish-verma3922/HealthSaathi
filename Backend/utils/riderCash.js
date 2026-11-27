// Cash that delivery partners collected on cash-on-delivery orders and still hold.
// inHand = cash collected on delivered COD orders − cash handed over (CashDeposit, recorded by an admin).
// A rider holding RIDER_CASH_LIMIT or more is not given new cash orders until they hand it over.
import mongoose from "mongoose";
import CashDeposit from "../models/CashDeposit.js";
import Order from "../models/Order.js";

const money = (value) => Math.round(value * 100) / 100;

// 0 turns the limit off.
export const riderCashLimit = () => {
  const value = Number(process.env.RIDER_CASH_LIMIT);
  return Number.isFinite(value) && value >= 0 ? value : 5000;
};

export const isOverCashLimit = (inHand) => {
  const limit = riderCashLimit();
  return limit > 0 && inHand >= limit;
};

const toIds = (userIds) => userIds.map((id) => new mongoose.Types.ObjectId(String(id)));

// Map of userId -> { collected, deposited, inHand, limit, overLimit } for the given riders.
export const cashHeldBy = async (userIds) => {
  const result = new Map();
  if (!userIds.length) return result;
  const ids = toIds(userIds);
  const [collected, deposited] = await Promise.all([
    Order.aggregate([
      { $match: { deliveryPartner: { $in: ids }, paymentMethod: "cod", "payment.cashCollectedAt": { $ne: null } } },
      { $group: { _id: "$deliveryPartner", amount: { $sum: { $ifNull: ["$total", "$subtotal"] } } } },
    ]),
    CashDeposit.aggregate([
      { $match: { user: { $in: ids } } },
      { $group: { _id: "$user", amount: { $sum: "$amount" } } },
    ]),
  ]);
  const collectedBy = new Map(collected.map((row) => [String(row._id), row.amount]));
  const depositedBy = new Map(deposited.map((row) => [String(row._id), row.amount]));
  const limit = riderCashLimit();
  for (const id of userIds.map(String)) {
    const total = money(collectedBy.get(id) ?? 0);
    const handed = money(depositedBy.get(id) ?? 0);
    const inHand = money(Math.max(0, total - handed));
    result.set(id, { collected: total, deposited: handed, inHand, limit, overLimit: isOverCashLimit(inHand) });
  }
  return result;
};

export const riderCashFor = async (userId) => (await cashHeldBy([userId])).get(String(userId));
