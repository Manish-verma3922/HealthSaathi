import express from "express";
import rateLimit from "express-rate-limit";
import { register, login, getMe, updateMe, changePassword, forgotPassword, resetPassword, logout } from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { getOtpConfig, sendOtp, verifyFirebasePhone, verifyOtp } from "../controllers/otp.controller.js";

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT || 20),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many authentication attempts. Please try again later." },
});

// Sending codes costs money (SMS) and can be abused, so it has its own per-IP limit.
const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.OTP_RATE_LIMIT || 10),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many verification codes requested. Please try again later." },
});

router.get("/otp/config", getOtpConfig);
router.post("/otp/send", otpSendLimiter, sendOtp);
router.post("/otp/verify", authLimiter, verifyOtp);
router.post("/otp/firebase", authLimiter, verifyFirebasePhone);
router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password", authLimiter, resetPassword);
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, updateMe);
router.patch("/password", authLimiter, requireAuth, changePassword);
router.post("/logout", requireAuth, logout);

export default router;
