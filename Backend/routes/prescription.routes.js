import express from "express";
import rateLimit from "express-rate-limit";
import { downloadPrescription, getMyPrescriptions, uploadPrescription } from "../controllers/prescription.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many uploads. Please try again later." },
});

router.use(requireAuth);
router.post("/", requireRole("patient"), uploadLimiter, uploadPrescription);
router.get("/", requireRole("patient"), getMyPrescriptions);
router.get("/:prescriptionId/file", downloadPrescription);

export default router;
