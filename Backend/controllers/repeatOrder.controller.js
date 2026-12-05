import mongoose from "mongoose";
import Order from "../models/Order.js";
import Medicine, { notExpired } from "../models/Medicine.js";
import RepeatOrder, { REPEAT_EVERY_DAYS } from "../models/RepeatOrder.js";
import { addDays, istParts } from "../utils/istTime.js";
import { mediaUrl } from "../utils/media.js";

const MAX_PLANS = 10;
const today = () => istParts().date;
const validId = (res, id) => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({ message: "Identifier is invalid." });
  return false;
};
const readEvery = (value) => (REPEAT_EVERY_DAYS.includes(Number(value)) ? Number(value) : null);

export const listRepeatOrders = async (req, res, next) => {
  try {
    const plans = await RepeatOrder.find({ user: req.user._id }).sort({ isActive: -1, nextDueOn: 1 }).lean();
    return res.json({ count: plans.length, plans, choices: REPEAT_EVERY_DAYS });
  } catch (error) {
    return next(error);
  }
};

// POST /api/repeat-orders { orderId, everyDays }
export const createRepeatOrder = async (req, res, next) => {
  try {
    const { orderId } = req.body || {};
    if (!validId(res, orderId)) return undefined;
    const everyDays = readEvery(req.body?.everyDays);
    if (!everyDays) return res.status(400).json({ message: `Choose every ${REPEAT_EVERY_DAYS.join(", ")} days.` });
    const order = await Order.findOne({ _id: orderId, customer: req.user._id, status: "delivered" }).populate("pharmacy", "name").lean();
    if (!order) return res.status(404).json({ message: "Only a delivered order can be repeated." });
    if (await RepeatOrder.countDocuments({ user: req.user._id, isActive: true }) >= MAX_PLANS) {
      return res.status(409).json({ message: `You can have up to ${MAX_PLANS} monthly refills.` });
    }
    const start = order.deliveredAt ? istParts(order.deliveredAt).date : today();
    let nextDueOn = addDays(start, everyDays);
    if (nextDueOn <= today()) nextDueOn = addDays(today(), everyDays);
    const plan = await RepeatOrder.findOneAndUpdate(
      { user: req.user._id, sourceOrder: order._id },
      {
        $set: {
          pharmacy: order.pharmacy?._id ?? order.pharmacy,
          pharmacyName: order.pharmacy?.name ?? "",
          items: order.items.map((item) => ({ medicine: item.medicine, name: item.name, quantity: item.quantity })),
          everyDays,
          nextDueOn,
          remindedFor: "",
          isActive: true,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    ).lean();
    return res.status(201).json({ message: `We will remind you to reorder every ${everyDays} days. Next refill: ${nextDueOn}.`, plan });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/repeat-orders/:planId { everyDays?, isActive?, skip? }
export const updateRepeatOrder = async (req, res, next) => {
  try {
    if (!validId(res, req.params.planId)) return undefined;
    const plan = await RepeatOrder.findOne({ _id: req.params.planId, user: req.user._id });
    if (!plan) return res.status(404).json({ message: "Monthly refill was not found." });
    const body = req.body || {};
    if (body.everyDays !== undefined) {
      const everyDays = readEvery(body.everyDays);
      if (!everyDays) return res.status(400).json({ message: `Choose every ${REPEAT_EVERY_DAYS.join(", ")} days.` });
      plan.everyDays = everyDays;
    }
    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") return res.status(400).json({ message: "isActive must be true or false." });
      plan.isActive = body.isActive;
      if (body.isActive && plan.nextDueOn <= today()) plan.nextDueOn = addDays(today(), plan.everyDays);
    }
    if (body.skip === true) {
      plan.nextDueOn = addDays(plan.nextDueOn > today() ? plan.nextDueOn : today(), plan.everyDays);
      plan.remindedFor = "";
    }
    await plan.save();
    const message = body.skip ? `Skipped. Next refill: ${plan.nextDueOn}.` : plan.isActive ? "Monthly refill updated." : "Monthly refill paused.";
    return res.json({ message, plan });
  } catch (error) {
    return next(error);
  }
};

export const deleteRepeatOrder = async (req, res, next) => {
  try {
    if (!validId(res, req.params.planId)) return undefined;
    const deleted = await RepeatOrder.findOneAndDelete({ _id: req.params.planId, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: "Monthly refill was not found." });
    return res.json({ message: "Monthly refill removed." });
  } catch (error) {
    return next(error);
  }
};

// POST /api/repeat-orders/:planId/reorder: today's listings for the cart, and the next due date moves on.
export const reorderRepeatOrder = async (req, res, next) => {
  try {
    if (!validId(res, req.params.planId)) return undefined;
    const plan = await RepeatOrder.findOne({ _id: req.params.planId, user: req.user._id });
    if (!plan) return res.status(404).json({ message: "Monthly refill was not found." });
    const medicines = await Medicine.find({ _id: { $in: plan.items.map((item) => item.medicine) }, isActive: true, $and: [notExpired()] })
      .populate("pharmacy", "name address city latitude longitude")
      .lean();
    const byId = new Map(medicines.map((medicine) => [String(medicine._id), medicine]));
    const available = [];
    const missing = [];
    for (const item of plan.items) {
      const medicine = byId.get(String(item.medicine));
      if (medicine && medicine.pharmacy && medicine.stockQuantity > 0) {
        available.push({ medicine: { ...medicine, image: mediaUrl(req, "medicine", medicine._id, medicine.image) }, quantity: Math.min(item.quantity, medicine.stockQuantity) });
      } else {
        missing.push(item.name);
      }
    }
    if (available.length) {
      plan.lastReorderedAt = new Date();
      plan.nextDueOn = addDays(today(), plan.everyDays);
      plan.remindedFor = "";
      await plan.save();
    }
    return res.json({ plan, available, missing });
  } catch (error) {
    return next(error);
  }
};
