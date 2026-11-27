import mongoose from "mongoose";
import Payout from "../models/Payout.js";
import User from "../models/User.js";
import { EARNING_ROLES, earningsFor, platformEarnings } from "../utils/earnings.js";
import { notify } from "../utils/notify.js";
import CashDeposit from "../models/CashDeposit.js";
import { riderCashFor } from "../utils/riderCash.js";
import { assignWaitingOrders } from "../utils/riderAssignment.js";

const PERIODS = ["7d", "30d", "90d", "all"];
const readPeriod = (value) => (PERIODS.includes(value) ? value : "30d");

// Doctor, store or delivery partner: their own earnings. Query: ?period=7d|30d|90d|all
export const getMyEarnings = async (req, res, next) => {
  try {
    return res.json(await earningsFor(req.user, readPeriod(req.query.period)));
  } catch (error) {
    return next(error);
  }
};

// Admin: platform income and partner balances.
export const getPlatformEarnings = async (req, res, next) => {
  try {
    return res.json(await platformEarnings(readPeriod(req.query.period)));
  } catch (error) {
    return next(error);
  }
};

// Admin: one partner's statement (same view the partner sees).
export const getPartnerEarnings = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) return res.status(400).json({ message: "Partner identifier is invalid." });
    const user = await User.findById(req.params.userId).select("fullName email role").lean();
    if (!user || !EARNING_ROLES.includes(user.role)) return res.status(404).json({ message: "Partner was not found." });
    return res.json({ user, ...(await earningsFor(user, readPeriod(req.query.period))) });
  } catch (error) {
    return next(error);
  }
};

// Admin: record money transferred to a partner. Body: { userId, amount, reference, note }.
export const recordPayout = async (req, res, next) => {
  try {
    const { userId, reference, note } = req.body || {};
    const amount = Math.round(Number(req.body?.amount) * 100) / 100;
    if (!mongoose.isValidObjectId(userId)) return res.status(400).json({ message: "Choose a partner." });
    if (!Number.isFinite(amount) || amount < 1 || amount > 10_000_000) return res.status(400).json({ message: "Enter an amount of at least ₹1." });
    const user = await User.findById(userId).select("fullName role").lean();
    if (!user || !EARNING_ROLES.includes(user.role)) return res.status(404).json({ message: "Partner was not found." });
    const payout = await Payout.create({
      user: user._id,
      amount,
      reference: typeof reference === "string" ? reference.trim().slice(0, 100) : "",
      note: typeof note === "string" ? note.trim().slice(0, 300) : "",
      recordedBy: req.user._id,
    });
    await notify(user._id, {
      type: "payout.sent",
      title: `Payout of ₹${amount} sent`,
      body: payout.reference ? `Reference ${payout.reference}. It may take a day to reach your bank.` : "It may take a day to reach your bank.",
      link: "/earnings",
      email: true,
    });
    return res.status(201).json({ message: `Payout of ₹${amount} recorded for ${user.fullName}.`, payout });
  } catch (error) {
    return next(error);
  }
};

// Admin: record cash a delivery partner handed over (collected on cash orders).
// Body: { userId, amount, reference, note }. Cannot exceed the cash the rider holds.
export const recordCashDeposit = async (req, res, next) => {
  try {
    const { userId, reference, note } = req.body || {};
    const amount = Math.round(Number(req.body?.amount) * 100) / 100;
    if (!mongoose.isValidObjectId(userId)) return res.status(400).json({ message: "Choose a delivery partner." });
    if (!Number.isFinite(amount) || amount < 1 || amount > 10_000_000) return res.status(400).json({ message: "Enter an amount of at least ₹1." });
    const user = await User.findById(userId).select("fullName role").lean();
    if (user?.role !== "delivery_boy") return res.status(404).json({ message: "Delivery partner was not found." });
    const cash = await riderCashFor(user._id);
    if (amount > cash.inHand + 0.001) {
      return res.status(422).json({ message: `${user.fullName} holds only ₹${cash.inHand} in collected cash.` });
    }
    const deposit = await CashDeposit.create({
      user: user._id,
      amount,
      reference: typeof reference === "string" ? reference.trim().slice(0, 100) : "",
      note: typeof note === "string" ? note.trim().slice(0, 300) : "",
      recordedBy: req.user._id,
    });
    const left = Math.round((cash.inHand - amount) * 100) / 100;
    await notify(user._id, {
      type: "cash.received",
      title: `Cash of ₹${amount} received`,
      body: left > 0 ? `Health Saathi received your cash. You still hold ₹${left}.` : "Health Saathi received your cash. You hold no collected cash now.",
      link: "/earnings",
    });
    // Riders who were over the limit can take cash orders again.
    assignWaitingOrders({ force: true }).catch((error) => console.error("Auto-assign failed:", error.message));
    return res.status(201).json({ message: `Cash of ₹${amount} recorded from ${user.fullName}.`, deposit, cash: { ...cash, inHand: left } });
  } catch (error) {
    return next(error);
  }
};
