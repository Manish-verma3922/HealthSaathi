import express from "express";
import rateLimit from "express-rate-limit";
import {
  deleteRecord,
  downloadRecord,
  getHealthRecords,
  getMyAccessLog,
  updateHealthProfile,
  uploadRecord,
} from "../controllers/health.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many uploads. Please try again later." },
});

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", getHealthRecords);
router.get("/access-log", getMyAccessLog);
router.patch("/profile", updateHealthProfile);
router.post("/records", uploadLimiter, uploadRecord);
router.get("/records/:recordId/file", downloadRecord);
router.delete("/records/:recordId", deleteRecord);

export default router;
