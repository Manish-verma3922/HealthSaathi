import express from "express";
import rateLimit from "express-rate-limit";
import {
  register, login, getMe, updateMe, changePassword, forgotPassword, resetPassword, logout,
  refresh, logoutEverywhere, createLinkedSession, getDeletionCheck, deleteMe,
} from "../controllers/auth.controller.js";
import { downloadMyLicense, getMyLicense, uploadMyLicense } from "../controllers/license.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { getOtpConfig, sendOtp, verifyOtp } from "../controllers/otp.controller.js";
import { adminLogin, verifyAdminLogin } from "../controllers/adminAccount.controller.js";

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
router.post("/admin/login/verify", adminLoginLimiter, verifyAdminLogin);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password", authLimiter, resetPassword);
router.get("/me", requireAuth, getMe);
router.patch("/me", requireAuth, updateMe);
router.patch("/password", authLimiter, requireAuth, changePassword);
// Refresh tokens are long random strings; this limit only stops floods.
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.REFRESH_RATE_LIMIT || 300),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests. Please try again shortly." },
});
router.post("/refresh", refreshLimiter, refresh);
router.post("/logout", refreshLimiter, logout);
router.post("/logout-all", requireAuth, logoutEverywhere);
router.post("/sessions", requireAuth, createLinkedSession);
router.get("/me/deletion-check", requireAuth, getDeletionCheck);
router.delete("/me", authLimiter, requireAuth, deleteMe);
router.get("/me/license", requireAuth, getMyLicense);
router.get("/me/license/file", requireAuth, downloadMyLicense);
router.post("/me/license", requireAuth, uploadMyLicense);

export default router;
