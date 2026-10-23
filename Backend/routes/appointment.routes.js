import express from "express";
import {
  createAppointment,
  getMyAppointments,
  cancelMyAppointment,
} from "../controllers/appointment.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", getMyAppointments);
router.post("/", createAppointment);
router.patch("/:appointmentId/cancel", cancelMyAppointment);

export default router;
