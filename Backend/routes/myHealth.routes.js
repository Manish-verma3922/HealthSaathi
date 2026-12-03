import express from "express";
import { getMyHealth } from "../controllers/myHealth.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.get("/", requireAuth, requireRole("patient"), getMyHealth);

export default router;
