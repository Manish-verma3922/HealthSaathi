import express from "express";
import { getSchedule, markVaccine } from "../controllers/vaccination.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", getSchedule);
router.put("/:vaccineKey", markVaccine);

export default router;
