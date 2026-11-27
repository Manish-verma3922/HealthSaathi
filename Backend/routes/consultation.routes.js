import express from "express";
import rateLimit from "express-rate-limit";
import {
  answerCall,
  downloadFile,
  endCall,
  getConsultation,
  getMessages,
  getSignals,
  loadConsultation,
  sendMessage,
  sendSignal,
  startCall,
} from "../controllers/consultation.controller.js";
import { downloadConsultationLabReport, downloadConsultationRecord, getConsultationHealth } from "../controllers/health.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();

// The room polls every few seconds (and faster while a call connects), so it has its own,
// higher limit instead of the general API one.
const roomLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.CONSULTATION_RATE_LIMIT || 3000),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests from this consultation. Please wait a moment." },
});
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many files sent. Please try again later." },
});
const onlyFileUploads = (req, res, next) => (typeof req.body?.data === "string" ? uploadLimiter(req, res, next) : next());

router.use(roomLimiter, requireAuth, requireRole("patient", "doctor"));
router.use("/:appointmentId", loadConsultation);
router.get("/:appointmentId", getConsultation);
router.get("/:appointmentId/messages", getMessages);
router.post("/:appointmentId/messages", onlyFileUploads, sendMessage);
router.get("/:appointmentId/files/:messageId", downloadFile);
router.post("/:appointmentId/call", startCall);
router.post("/:appointmentId/call/answer", answerCall);
router.post("/:appointmentId/call/end", endCall);
router.post("/:appointmentId/call/signals", sendSignal);
router.get("/:appointmentId/call/signals", getSignals);
router.get("/:appointmentId/health", getConsultationHealth);
router.get("/:appointmentId/health/records/:recordId/file", downloadConsultationRecord);
router.get("/:appointmentId/health/lab-reports/:bookingId/file", downloadConsultationLabReport);

export default router;
