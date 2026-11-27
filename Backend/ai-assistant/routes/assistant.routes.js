import express from "express";
import rateLimit from "express-rate-limit";
import { optionalAuth, requireAuth, requireRole } from "../../middleware/auth.js";
import {
  createSession, deleteSession, getSession, getStatus, giveFeedback, listSessions, loadSession, regenerate, renameSession,
  sendMessage, updatePatient,
} from "../controllers/chat.controller.js";
import {
  getAiStats, learnNow, listInsights, listLessons, reviewInsight, reviewLesson,
} from "../controllers/learning.controller.js";

const router = express.Router();

// Each answer can call Claude, so messages have their own, tighter limit.
const messageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AI_MESSAGE_RATE_LIMIT || 40),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "You've sent a lot of messages. Please wait a few minutes and try again." },
});

// Admin: what the assistant has learned.
router.get("/admin/stats", requireAuth, requireRole("admin"), getAiStats);
router.get("/admin/insights", requireAuth, requireRole("admin"), listInsights);
router.patch("/admin/insights/:insightId", requireAuth, requireRole("admin"), reviewInsight);
router.get("/admin/lessons", requireAuth, requireRole("admin"), listLessons);
router.patch("/admin/lessons/:lessonId", requireAuth, requireRole("admin"), reviewLesson);
router.post("/admin/learn", requireAuth, requireRole("admin"), learnNow);

// Patients and visitors.
router.get("/status", getStatus);
router.get("/sessions", requireAuth, listSessions);
router.post("/sessions", optionalAuth, createSession);
router.use("/sessions/:sessionId", optionalAuth, loadSession);
router.get("/sessions/:sessionId", getSession);
router.patch("/sessions/:sessionId", renameSession);
router.patch("/sessions/:sessionId/patient", updatePatient);
router.post("/sessions/:sessionId/messages", messageLimiter, sendMessage);
router.post("/sessions/:sessionId/regenerate", messageLimiter, regenerate);
router.post("/sessions/:sessionId/messages/:messageId/feedback", giveFeedback);
router.delete("/sessions/:sessionId", deleteSession);

export default router;
