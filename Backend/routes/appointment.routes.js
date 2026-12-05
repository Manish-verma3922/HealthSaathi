import express from "express";
import {
  createAppointment,
  getMyAppointments,
  cancelMyAppointment,
  createInstantAppointment,
  getPrescriptionPharmacies,
  resumeAppointmentPayment,
  verifyAppointmentPayment,
  rescheduleMyAppointment,
  getMyQueueToken,
} from "../controllers/appointment.controller.js";
import { downloadAppointmentReceipt } from "../controllers/receipt.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", getMyAppointments);
router.post("/", createAppointment);
router.post("/instant", createInstantAppointment);
router.patch("/:appointmentId/cancel", cancelMyAppointment);
router.patch("/:appointmentId/reschedule", rescheduleMyAppointment);
router.post("/:appointmentId/payment", resumeAppointmentPayment);
router.post("/:appointmentId/payment/verify", verifyAppointmentPayment);
router.get("/:appointmentId/prescription/pharmacies", getPrescriptionPharmacies);
router.get("/:appointmentId/queue", getMyQueueToken);
router.get("/:appointmentId/receipt", downloadAppointmentReceipt);

export default router;
