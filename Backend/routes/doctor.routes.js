import express from "express";
import {
  cancelConfirmedAppointment,
  completeAppointment,
  confirmAppointment,
  getDoctorAppointments,
  getMyAvailability,
  loadMyDoctorProfile,
  rejectAppointment,
  setMyAvailability,
  setInstantAvailability,
  getMyQueue,
  moveMyQueue,
} from "../controllers/doctor.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("doctor"), loadMyDoctorProfile);
router.get("/availability", getMyAvailability);
router.put("/availability", setMyAvailability);
router.patch("/instant", setInstantAvailability);
router.get("/appointments", getDoctorAppointments);
router.patch("/appointments/:appointmentId/confirm", confirmAppointment);
router.patch("/appointments/:appointmentId/reject", rejectAppointment);
router.patch("/appointments/:appointmentId/cancel", cancelConfirmedAppointment);
router.patch("/appointments/:appointmentId/complete", completeAppointment);
router.get("/queue", getMyQueue);
router.patch("/queue", moveMyQueue);

export default router;
