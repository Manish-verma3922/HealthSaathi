import express from "express";
import rateLimit from "express-rate-limit";
import { register, login, getMe, updateMe, changePassword, forgotPassword, resetPassword, logout } from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { getOtpConfig, sendOtp, verifyOtp } from "../controllers/otp.controller.js";
import { adminLogin } from "../controllers/adminAccount.controller.js";

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT || 20),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many authentication attempts. Please try again later." },
});

// Sending codes can be abused to flood inboxes, so it has its own per-IP limit.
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
router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
// Admins have a stricter limit: guessing a password and a 12-character code is meant to be hopeless.
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.ADMIN_LOGIN_RATE_LIMIT || 10),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many admin sign-in attempts. Please try again in 15 minutes." },
});
router.post("/admin/login", adminLoginLimiter, adminLogin);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password", authLimiter, resetPassword);
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, updateMe);
router.patch("/password", authLimiter, requireAuth, changePassword);
router.post("/logout", requireAuth, logout);

export default router;
