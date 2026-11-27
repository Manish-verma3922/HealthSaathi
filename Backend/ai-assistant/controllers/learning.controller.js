// Admin view of what the assistant has learned, with approve / reject controls.
import mongoose from "mongoose";
import AiChatSession from "../models/AiChatSession.js";
import AiInsight from "../models/AiInsight.js";
import AiLearningCase from "../models/AiLearningCase.js";
import AiFeedbackStat from "../models/AiFeedbackStat.js";
import AiChatLesson, { statusFromVote } from "../models/AiChatLesson.js";
import { runChatLearning } from "../services/chatLearner.js";
import { rebuildInsight, runLearning } from "../services/learner.js";
import { modelInfo, retrain } from "../services/training.js";

const STATUSES = ["learning", "trusted", "approved", "rejected"];

// Approving or rejecting a pattern changes what the model learns from; retrain in the background.
const retrainLater = () => retrain().catch((error) => console.error("AI model training failed:", error.message));

export const listInsights = async (req, res, next) => {
  try {
    const filter = STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
    const insights = await AiInsight.find(filter).sort({ caseCount: -1, updatedAt: -1 }).limit(200).lean();
    return res.json({ insights });
  } catch (error) {
    return next(error);
  }
};

// Body: { status: "approved" | "rejected" | "auto", adminNote? }
export const reviewInsight = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.insightId)) return res.status(404).json({ message: "Insight not found." });
    const insight = await AiInsight.findById(req.params.insightId);
    if (!insight) return res.status(404).json({ message: "Insight not found." });
    const { status } = req.body || {};
    if (!["approved", "rejected", "auto"].includes(status)) {
      return res.status(400).json({ message: "Status must be approved, rejected or auto." });
    }
    if (typeof req.body.adminNote === "string") insight.adminNote = req.body.adminNote.trim().slice(0, 500);
    if (status === "auto") {
      insight.reviewedAt = undefined;
      insight.reviewedBy = undefined;
      await insight.save();
      const rebuilt = await rebuildInsight(insight.conditionKey, insight.condition);
      retrainLater();
      return res.json({ insight: rebuilt });
    }
    insight.status = status;
    insight.reviewedAt = new Date();
    insight.reviewedBy = req.user._id;
    await insight.save();
    retrainLater();
    return res.json({ insight });
  } catch (error) {
    return next(error);
  }
};

export const learnNow = async (_req, res, next) => {
  try {
    const summary = await runLearning({ limit: 100 });
    if (summary.busy) return res.status(409).json({ message: "Learning is already running. Try again in a minute." });
    const chats = await runChatLearning({ limit: 30 });
    // Also picks up new files in data/training/.
    const { stats, warnings } = await retrain();
    const chatText = chats.off
      ? "Chats: local AI (Ollama) is off. "
      : `Chats: read ${chats.chats}, ${chats.learned} answer(s) learned (${chats.trusted} with 👍). `;
    return res.json({
      message: `Studied ${summary.processed} consultation(s): ${summary.learned} learned, ${summary.skipped} skipped. ${chatText}`
        + `Model retrained: ${stats.diseases} diseases, ${stats.answers} answers${warnings.length ? `, ${warnings.length} problem(s) in training files` : ""}.`,
      summary,
      chats,
      model: { stats, warnings: warnings.slice(0, 20) },
    });
  } catch (error) {
    return next(error);
  }
};

const LESSON_STATUSES = ["learning", "trusted", "approved", "rejected"];

// Questions & answers learned from the assistant's chats.
export const listLessons = async (req, res, next) => {
  try {
    const filter = LESSON_STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
    const lessons = await AiChatLesson.find(filter).select("-session -messageId").sort({ createdAt: -1 }).limit(200).lean();
    return res.json({ lessons });
  } catch (error) {
    return next(error);
  }
};

// Body: { status: "approved" | "rejected" | "auto" } (auto: follow the patient's vote again).
export const reviewLesson = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.lessonId)) return res.status(404).json({ message: "Lesson not found." });
    const lesson = await AiChatLesson.findById(req.params.lessonId);
    if (!lesson) return res.status(404).json({ message: "Lesson not found." });
    const { status } = req.body || {};
    if (!["approved", "rejected", "auto"].includes(status)) {
      return res.status(400).json({ message: "Status must be approved, rejected or auto." });
    }
    if (status === "auto") {
      lesson.status = statusFromVote(lesson.helpful);
      lesson.reviewedAt = undefined;
      lesson.reviewedBy = undefined;
    } else {
      lesson.status = status;
      lesson.reviewedAt = new Date();
      lesson.reviewedBy = req.user._id;
    }
    await lesson.save();
    retrainLater();
    const { session, messageId, ...rest } = lesson.toObject();
    return res.json({ lesson: rest });
  } catch (error) {
    return next(error);
  }
};

export const getAiStats = async (_req, res, next) => {
  try {
    const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
    const [sessions, sessionsThisWeek, emergencies, cases, feedback, recentComplaints, feedbackByCondition, model] = await Promise.all([
      AiChatSession.countDocuments(),
      AiChatSession.countDocuments({ createdAt: { $gte: weekAgo } }),
      AiChatSession.countDocuments({ lastTriage: "emergency" }),
      AiLearningCase.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      AiChatSession.aggregate([
        { $unwind: "$messages" },
        { $match: { "messages.feedback.helpful": { $exists: true } } },
        { $group: { _id: "$messages.feedback.helpful", count: { $sum: 1 } } },
      ]),
      AiChatSession.aggregate([
        { $unwind: "$messages" },
        { $match: { "messages.feedback.helpful": false } },
        { $sort: { "messages.feedback.at": -1 } },
        { $limit: 10 },
        { $project: { _id: 0, sessionTitle: "$title", answer: { $substrCP: ["$messages.text", 0, 300] }, comment: "$messages.feedback.comment", at: "$messages.feedback.at" } },
      ]),
      // What patients think, per condition (the assistant reads this before answering).
      AiFeedbackStat.find().sort({ updatedAt: -1 }).limit(15).select("condition helpful notHelpful").lean(),
      modelInfo(),
    ]);
    const lessons = await AiChatLesson.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
    const countOf = (list, id) => list.find((item) => item._id === id)?.count || 0;
    return res.json({
      sessions,
      sessionsThisWeek,
      emergencies,
      casesLearned: countOf(cases, "learned"),
      casesSkipped: countOf(cases, "skipped"),
      lessonsUsed: countOf(lessons, "trusted") + countOf(lessons, "approved"),
      lessonsWaiting: countOf(lessons, "learning"),
      helpful: countOf(feedback, true),
      notHelpful: countOf(feedback, false),
      recentComplaints,
      feedbackByCondition,
      model: model ? { trainedAt: model.trainedAt, ...model.stats } : null,
    });
  } catch (error) {
    return next(error);
  }
};
