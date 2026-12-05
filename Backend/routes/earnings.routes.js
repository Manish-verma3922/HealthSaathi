import express from "express";
import { getMyEarnings } from "../controllers/earnings.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.get("/me", requireAuth, requireRole("doctor", "medical_store", "delivery_boy", "lab_partner", "ambulance_provider", "home_care_provider"), getMyEarnings);

export default router;
