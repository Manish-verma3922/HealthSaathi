import mongoose from "mongoose";
import CarePlan, { CARE_CONDITIONS, PLAN_MONTHS } from "../models/CarePlan.js";
import CarePlanEnrollment, { ENROLLMENT_STATUSES } from "../models/CarePlanEnrollment.js";
import User from "../models/User.js";
import { STARTER_CARE_PLANS } from "../data/carePlans.js";
import { resolvePerson } from "../utils/health.js";
import { addDays, istParts } from "../utils/istTime.js";
import { inBackground, notify } from "../utils/notify.js";

const PUBLIC_FIELDS = "name slug condition description monthlyPrice benefits consultsPerMonth medicineDiscountPercent";
const today = () => istParts().date;
const validId = (res, id) => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({ message: "Identifier is invalid." });
  return false;
};

// ---------- Patients ----------

export const listPlans = async (_req, res, next) => {
  try {
    const plans = await CarePlan.find({ isActive: true }).select(PUBLIC_FIELDS).sort({ monthlyPrice: 1 }).lean();
    return res.json({ count: plans.length, plans, months: PLAN_MONTHS });
  } catch (error) {
    return next(error);
  }
};

// POST /api/care-plans/enroll { planId, months, memberId?, notes? }
export const enroll = async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!validId(res, body.planId)) return undefined;
    const months = Number(body.months ?? 1);
    if (!PLAN_MONTHS.includes(months)) return res.status(400).json({ message: `Choose ${PLAN_MONTHS.join(", ")} months.` });
    const plan = await CarePlan.findOne({ _id: body.planId, isActive: true }).lean();
    if (!plan) return res.status(404).json({ message: "This plan is not available." });
    const person = await resolvePerson(req.user, body.memberId);
    if (person.error) return res.status(person.status).json({ message: person.error });
    const memberId = person.member?._id ?? null;
    if (await CarePlanEnrollment.exists({ user: req.user._id, member: memberId, plan: plan._id, status: { $in: ["requested", "active"] } })) {
      return res.status(409).json({ message: `${person.name} already has ${plan.name}.` });
    }
    const enrollment = await CarePlanEnrollment.create({
      user: req.user._id,
      member: memberId,
      personName: person.name,
      plan: plan._id,
      planName: plan.name,
      months,
      monthlyPrice: plan.monthlyPrice,
      total: plan.monthlyPrice * months,
      notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : "",
    });
    const admins = await User.find({ role: "admin", isActive: true }).select("_id").lean();
    inBackground(notify(admins.map((admin) => admin._id), {
      type: "careplan.new",
      title: `New care plan request: ${plan.name}`,
      body: `${person.name} · ${months} month${months > 1 ? "s" : ""} · ₹${enrollment.total}.`,
      link: "/admin",
      email: true,
    }));
    return res.status(201).json({ message: "Request sent. Our care team will call you to explain the plan and take payment.", enrollment });
  } catch (error) {
    return next(error);
  }
};

export const listMyEnrollments = async (req, res, next) => {
  try {
    const enrollments = await CarePlanEnrollment.find({ user: req.user._id }).populate("plan", PUBLIC_FIELDS).sort({ createdAt: -1 }).limit(30).lean();
    return res.json({ count: enrollments.length, enrollments });
  } catch (error) {
    return next(error);
  }
};

export const cancelMyEnrollment = async (req, res, next) => {
  try {
    if (!validId(res, req.params.enrollmentId)) return undefined;
    const enrollment = await CarePlanEnrollment.findOneAndUpdate(
      { _id: req.params.enrollmentId, user: req.user._id, status: "requested" },
      { $set: { status: "cancelled" } },
      { returnDocument: "after" },
    );
    if (!enrollment) return res.status(409).json({ message: "Only a request that is not active yet can be cancelled here. For an active plan, contact us." });
    return res.json({ message: "Request cancelled.", enrollment });
  } catch (error) {
    return next(error);
  }
};

// ---------- Admin ----------

const readPlan = (body, { partial }) => {
  const update = {};
  if (!partial || body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (name.length < 3) return { error: "Enter the plan name." };
    update.name = name.slice(0, 120);
  }
  if (!partial || body.condition !== undefined) {
    if (!CARE_CONDITIONS.includes(body.condition)) return { error: "Choose a condition." };
    update.condition = body.condition;
  }
  if (!partial || body.monthlyPrice !== undefined) {
    const price = Number(body.monthlyPrice);
    if (!Number.isFinite(price) || price < 0 || price > 100000) return { error: "Monthly price must be 0 to 100000." };
    update.monthlyPrice = price;
  }
  if (body.consultsPerMonth !== undefined && body.consultsPerMonth !== "") {
    const consults = Number(body.consultsPerMonth);
    if (!Number.isInteger(consults) || consults < 0 || consults > 30) return { error: "Consultations per month must be 0 to 30." };
    update.consultsPerMonth = consults;
  }
  if (body.medicineDiscountPercent !== undefined && body.medicineDiscountPercent !== "") {
    const discount = Number(body.medicineDiscountPercent);
    if (!Number.isFinite(discount) || discount < 0 || discount > 50) return { error: "Medicine discount must be 0 to 50%." };
    update.medicineDiscountPercent = discount;
  }
  if (typeof body.description === "string") update.description = body.description.trim().slice(0, 1000);
  if (body.benefits !== undefined) {
    const list = Array.isArray(body.benefits) ? body.benefits : String(body.benefits).split("\n");
    update.benefits = list.map((item) => String(item).trim()).filter(Boolean).slice(0, 12).map((item) => item.slice(0, 160));
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") return { error: "isActive must be true or false." };
    update.isActive = body.isActive;
  }
  return { update };
};

export const adminListPlans = async (_req, res, next) => {
  try {
    const plans = await CarePlan.find().sort({ isActive: -1, monthlyPrice: 1 }).lean();
    return res.json({ count: plans.length, plans });
  } catch (error) {
    return next(error);
  }
};

export const adminCreatePlan = async (req, res, next) => {
  try {
    const { update, error } = readPlan(req.body || {}, { partial: false });
    if (error) return res.status(400).json({ message: error });
    const slug = update.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
    if (await CarePlan.exists({ slug })) return res.status(409).json({ message: "A plan with this name already exists." });
    const plan = await CarePlan.create({ ...update, slug });
    return res.status(201).json({ message: "Plan added.", plan });
  } catch (error) {
    return next(error);
  }
};

export const adminUpdatePlan = async (req, res, next) => {
  try {
    if (!validId(res, req.params.planId)) return undefined;
    const { update, error } = readPlan(req.body || {}, { partial: true });
    if (error) return res.status(400).json({ message: error });
    const plan = await CarePlan.findByIdAndUpdate(req.params.planId, { $set: update }, { returnDocument: "after", runValidators: true });
    if (!plan) return res.status(404).json({ message: "Plan was not found." });
    return res.json({ message: "Plan updated.", plan });
  } catch (error) {
    return next(error);
  }
};

export const adminImportStarterPlans = async (_req, res, next) => {
  try {
    let added = 0;
    for (const plan of STARTER_CARE_PLANS) {
      const result = await CarePlan.updateOne({ slug: plan.slug }, { $setOnInsert: plan }, { upsert: true });
      added += result.upsertedCount;
    }
    return res.json({ message: added ? `${added} starter plans added.` : "Starter plans are already there.", added });
  } catch (error) {
    return next(error);
  }
};

export const adminListEnrollments = async (req, res, next) => {
  try {
    const filter = ENROLLMENT_STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
    const enrollments = await CarePlanEnrollment.find(filter).populate("user", "fullName mobile email").sort({ createdAt: -1 }).limit(200).lean();
    return res.json({ count: enrollments.length, enrollments });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/admin/care-plans/enrollments/:id { status: "active" | "cancelled", adminNote }
export const adminUpdateEnrollment = async (req, res, next) => {
  try {
    if (!validId(res, req.params.enrollmentId)) return undefined;
    const { status, adminNote } = req.body || {};
    const enrollment = await CarePlanEnrollment.findById(req.params.enrollmentId);
    if (!enrollment) return res.status(404).json({ message: "Enrollment was not found." });
    const allowed = { requested: ["active", "cancelled"], active: ["cancelled"] }[enrollment.status] ?? [];
    if (!allowed.includes(status)) return res.status(409).json({ message: `A ${enrollment.status} plan cannot become ${status}.` });
    if (typeof adminNote === "string") enrollment.adminNote = adminNote.trim().slice(0, 500);
    enrollment.status = status;
    if (status === "active") {
      enrollment.startsOn = today();
      enrollment.endsOn = addDays(today(), enrollment.months * 30);
    }
    await enrollment.save();
    inBackground(notify(enrollment.user, status === "active"
      ? { type: "careplan.active", title: `${enrollment.planName} is active`, body: `For ${enrollment.personName}, until ${enrollment.endsOn}. Book your first follow-up from the Doctors page.`, link: "/care-plans", email: true }
      : { type: "careplan.cancelled", title: `${enrollment.planName} was cancelled`, body: enrollment.adminNote || "Contact us if you have questions.", link: "/care-plans", email: true }));
    return res.json({ message: status === "active" ? "Plan activated." : "Plan cancelled.", enrollment });
  } catch (error) {
    return next(error);
  }
};

// Daily: remind 5 days before a plan ends, and mark ended plans as expired.
export const sweepCarePlans = async (now = new Date()) => {
  const date = istParts(now).date;
  const ending = await CarePlanEnrollment.find({ status: "active", renewalReminded: false, endsOn: { $lte: addDays(date, 5), $gte: date } }).limit(1000).lean();
  for (const enrollment of ending) {
    const claimed = await CarePlanEnrollment.updateOne({ _id: enrollment._id, renewalReminded: false }, { $set: { renewalReminded: true } });
    if (!claimed.modifiedCount) continue;
    await notify(enrollment.user, {
      type: "careplan.ending",
      title: `${enrollment.planName} ends on ${enrollment.endsOn}`,
      body: `Renew it for ${enrollment.personName} to keep the follow-ups and discounts.`,
      link: "/care-plans",
      email: true,
    });
  }
  const expired = await CarePlanEnrollment.updateMany({ status: "active", endsOn: { $lt: date } }, { $set: { status: "expired" } });
  return { reminded: ending.length, expired: expired.modifiedCount };
};
