// Wallet balance, paying with it, refunds and refer-and-earn rewards.
import { randomInt } from "node:crypto";
import mongoose from "mongoose";
import User from "../models/User.js";
import Order from "../models/Order.js";
import WalletTransaction from "../models/WalletTransaction.js";
import { inBackground, notify } from "./notify.js";

const money = (value) => Math.round(value * 100) / 100;
const amountSetting = (name, fallback) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};
// What each side gets when a referred friend's first order is delivered.
export const referralRewards = () => ({
  referrer: amountSetting("REFERRAL_REWARD", 50),
  friend: amountSetting("REFERRAL_WELCOME", 50),
});

export const walletBalance = async (userId) => {
  const [row] = await WalletTransaction.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(userId)) } },
    { $group: { _id: null, balance: { $sum: "$amount" } } },
  ]);
  return money(row?.balance ?? 0);
};

// Adds a transaction once (the key makes repeats harmless). Returns true if it was new.
export const recordWallet = async ({ user, amount, type, order, note = "", key }) => {
  try {
    await WalletTransaction.create({ user, amount: money(amount), type, order, note, key });
    return true;
  } catch (error) {
    if (error.code === 11000) return false;
    throw error;
  }
};

// Takes `amount` from the wallet for an order. Returns false if the balance is not enough.
export const payFromWallet = async ({ userId, orderId, amount }) => {
  if (amount <= 0) return true;
  if ((await walletBalance(userId)) < amount) return false;
  await recordWallet({ user: userId, amount: -amount, type: "order_payment", order: orderId, note: "Used on a medicine order", key: `order:${orderId}:pay` });
  // Two orders at the same moment could both pass the check above; undo this one if so.
  if ((await walletBalance(userId)) < 0) {
    await WalletTransaction.deleteOne({ key: `order:${orderId}:pay` });
    return false;
  }
  return true;
};

// Puts wallet money back when an order is cancelled, rejected or never paid.
export const refundWalletForOrder = async (order) => {
  if (!(order?.walletUsed > 0)) return false;
  return recordWallet({
    user: order.customer?._id ?? order.customer,
    amount: order.walletUsed,
    type: "order_refund",
    order: order._id,
    note: "Returned from a cancelled order",
    key: `order:${order._id}:refund`,
  });
};

// A short code such as "ASHA4821" that friends type at sign-up.
export const ensureReferralCode = async (user) => {
  if (user.referralCode) return user.referralCode;
  const base = String(user.fullName || "HS").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4).padEnd(2, "X");
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = `${base}${randomInt(1000, 10000)}`;
    const updated = await User.findOneAndUpdate(
      { _id: user._id, referralCode: { $exists: false } },
      { $set: { referralCode: code } },
      { returnDocument: "after" },
    ).catch((error) => (error.code === 11000 ? null : Promise.reject(error)));
    if (updated?.referralCode) return updated.referralCode;
    const fresh = await User.findById(user._id).select("referralCode").lean();
    if (fresh?.referralCode) return fresh.referralCode;
  }
  throw new Error("Could not create a referral code.");
};

// The user a sign-up code belongs to (only patients can refer).
export const findReferrer = async (code) => {
  const value = typeof code === "string" ? code.trim().toUpperCase() : "";
  if (!/^[A-Z]{2,4}\d{4}$/.test(value)) return null;
  return User.findOne({ referralCode: value, role: "patient", isActive: true }).select("_id fullName").lean();
};

// After a delivery: if this was a referred customer's first delivered order, reward both people.
export const rewardReferralOnDelivery = async (order) => {
  const customer = await User.findById(order.customer).select("referredBy fullName").lean();
  if (!customer?.referredBy) return false;
  const delivered = await Order.countDocuments({ customer: order.customer, status: "delivered" });
  if (delivered !== 1) return false;
  const { referrer, friend } = referralRewards();
  const gaveReferrer = referrer > 0 && await recordWallet({
    user: customer.referredBy, amount: referrer, type: "referral_reward", order: order._id,
    note: `${customer.fullName} placed their first order`, key: `referral:${order.customer}:referrer`,
  });
  const gaveFriend = friend > 0 && await recordWallet({
    user: order.customer, amount: friend, type: "referral_welcome", order: order._id,
    note: "Welcome reward for joining with a referral code", key: `referral:${order.customer}:friend`,
  });
  if (gaveReferrer) {
    inBackground(notify(customer.referredBy, {
      type: "wallet.credit", title: `₹${referrer} added to your wallet`,
      body: `${customer.fullName} joined with your code and got their first order. Thank you!`, link: "/wallet",
    }));
  }
  if (gaveFriend) {
    inBackground(notify(order.customer, {
      type: "wallet.credit", title: `₹${friend} added to your wallet`,
      body: "A thank-you for joining with a referral code. Use it on your next order.", link: "/wallet",
    }));
  }
  return Boolean(gaveReferrer || gaveFriend);
};
