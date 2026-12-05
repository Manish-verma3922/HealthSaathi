import mongoose from "mongoose";
import Review, { REVIEW_TARGETS } from "../models/Review.js";
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import Medicine from "../models/Medicine.js";
import Order from "../models/Order.js";
import Pharmacy from "../models/Pharmacy.js";
import LabBooking from "../models/LabBooking.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import HomeCareBooking from "../models/HomeCareBooking.js";
import HomeCareService from "../models/HomeCareService.js";

const TARGET_MODELS = { doctor: DoctorProfile, pharmacy: Pharmacy, medicine: Medicine, lab: LabPartnerProfile, home_care: HomeCareService };
const NOT_YET = {
  doctor: "after a completed consultation",
  pharmacy: "after an order is delivered",
  medicine: "after it is delivered to you",
  lab: "after your report is ready",
  home_care: "after a completed home visit",
};
const PAGE_SIZE = 10;

const readTarget = (source) => {
  const targetType = source?.targetType;
  const target = source?.target;
  if (!REVIEW_TARGETS.includes(targetType) || !mongoose.isValidObjectId(target)) return null;
  return { targetType, target: new mongoose.Types.ObjectId(String(target)) };
};

// Only verified customers may review: a completed consultation with the doctor,
// a delivered order from the pharmacy / containing the medicine, a lab booking whose
// report is out, or a completed home care visit.
export const canReview = async (userId, { targetType, target }) => {
  if (targetType === "lab") {
    return Boolean(await LabBooking.exists({ patient: userId, lab: target, status: { $in: ["report_ready", "completed"] } }));
  }
  if (targetType === "home_care") {
    return Boolean(await HomeCareBooking.exists({ patient: userId, service: target, status: "completed" }));
  }
  if (targetType === "doctor") {
    return Boolean(await Appointment.exists({ patient: userId, doctor: target, status: "completed" }));
  }
  if (targetType === "pharmacy") {
    return Boolean(await Order.exists({ customer: userId, pharmacy: target, status: "delivered" }));
  }
  return Boolean(await Order.exists({ customer: userId, status: "delivered", "items.medicine": target }));
};

// Recomputes the average shown on the doctor, pharmacy or medicine.
const refreshAverage = async ({ targetType, target }) => {
  const [summary] = await Review.aggregate([
    { $match: { targetType, target, isHidden: false } },
    { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  const rating = summary ? Math.round(summary.average * 10) / 10 : 0;
  const count = summary?.count ?? 0;
  const countField = targetType === "doctor" ? "reviewCount" : "reviews";
  await TARGET_MODELS[targetType].updateOne({ _id: target }, { $set: { rating, [countField]: count } });
};

// Shows reviewers by first name and initial only.
const publicAuthor = (author) => {
  const [first = "Patient", ...rest] = String(author?.fullName ?? "").trim().split(/\s+/);
  return `${first}${rest.length ? ` ${rest.at(-1)[0]}.` : ""}`;
};

// Public: visible reviews with the rating summary. Query: targetType, target, page.
export const listReviews = async (req, res, next) => {
  try {
    const key = readTarget(req.query);
    if (!key) return res.status(400).json({ message: "Choose what to review." });
    const page = Math.max(1, Math.min(50, Number.parseInt(req.query.page, 10) || 1));
    const filter = { ...key, isHidden: false };
    const [reviews, breakdown] = await Promise.all([
      Review.find(filter).populate("author", "fullName").sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
      Review.aggregate([{ $match: filter }, { $group: { _id: "$rating", count: { $sum: 1 } } }]),
    ]);
    const counts = Object.fromEntries([1, 2, 3, 4, 5].map((stars) => [stars, breakdown.find((row) => row._id === stars)?.count ?? 0]));
    const count = Object.values(counts).reduce((sum, value) => sum + value, 0);
    const total = Object.entries(counts).reduce((sum, [stars, value]) => sum + Number(stars) * value, 0);
    return res.json({
      summary: { average: count ? Math.round((total / count) * 10) / 10 : 0, count, breakdown: counts },
      page,
      hasMore: page * PAGE_SIZE < count,
      reviews: reviews.map((review) => ({
        _id: review._id,
        rating: review.rating,
        comment: review.comment,
        author: publicAuthor(review.author),
        createdAt: review.createdAt,
        updatedAt: review.updatedAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

// The signed-in patient's own review of a target, and whether they may write one.
export const getMyReview = async (req, res, next) => {
  try {
    const key = readTarget(req.query);
    if (!key) return res.status(400).json({ message: "Choose what to review." });
    const [review, eligible] = await Promise.all([
      Review.findOne({ ...key, author: req.user._id }).select("rating comment isHidden createdAt updatedAt").lean(),
      canReview(req.user._id, key),
    ]);
    return res.json({ review, canReview: eligible });
  } catch (error) {
    return next(error);
  }
};

// Creates or replaces the patient's review. Body: { targetType, target, rating, comment }.
export const saveReview = async (req, res, next) => {
  try {
    const key = readTarget(req.body);
    if (!key) return res.status(400).json({ message: "Choose what to review." });
    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Choose a rating from 1 to 5 stars." });
    }
    const comment = typeof req.body.comment === "string" ? req.body.comment.trim().slice(0, 1000) : "";
    if (!(await canReview(req.user._id, key))) {
      const name = key.targetType === "home_care" ? "home care service" : key.targetType;
      return res.status(403).json({ message: `You can review this ${name} only ${NOT_YET[key.targetType]}.` });
    }
    const review = await Review.findOneAndUpdate(
      { ...key, author: req.user._id },
      { $set: { rating, comment } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    ).lean();
    await refreshAverage(key);
    return res.status(201).json({ message: "Thank you! Your review is saved.", review });
  } catch (error) {
    return next(error);
  }
};

// The author (or an admin) deletes a review.
export const deleteReview = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.reviewId)) return res.status(400).json({ message: "Review identifier is invalid." });
    const filter = { _id: req.params.reviewId, ...(req.user.role !== "admin" && { author: req.user._id }) };
    const review = await Review.findOneAndDelete(filter).lean();
    if (!review) return res.status(404).json({ message: "Review was not found." });
    await refreshAverage(review);
    return res.json({ message: "Review deleted." });
  } catch (error) {
    return next(error);
  }
};

// Admin: hide or show a review (hidden reviews do not count towards the average).
export const setReviewHidden = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.reviewId) || typeof req.body?.isHidden !== "boolean") {
      return res.status(400).json({ message: "Send isHidden as true or false." });
    }
    const review = await Review.findByIdAndUpdate(req.params.reviewId, { $set: { isHidden: req.body.isHidden } }, { returnDocument: "after" }).lean();
    if (!review) return res.status(404).json({ message: "Review was not found." });
    await refreshAverage(review);
    return res.json({ message: req.body.isHidden ? "Review hidden." : "Review visible again.", review });
  } catch (error) {
    return next(error);
  }
};

// Admin: newest reviews across the site, for moderation.
export const listAllReviews = async (_req, res, next) => {
  try {
    const reviews = await Review.find().populate("author", "fullName email").sort({ createdAt: -1 }).limit(100).lean();
    const names = {};
    for (const targetType of REVIEW_TARGETS) {
      const ids = reviews.filter((review) => review.targetType === targetType).map((review) => review.target);
      const docs = await TARGET_MODELS[targetType].find({ _id: { $in: ids } }).select("name").lean();
      docs.forEach((doc) => { names[String(doc._id)] = doc.name; });
    }
    return res.json({ reviews: reviews.map((review) => ({ ...review, targetName: names[String(review.target)] ?? "Removed" })) });
  } catch (error) {
    return next(error);
  }
};
