import express from "express";
import {
  cancelMyLabBooking,
  createLabBooking,
  downloadLabReport,
  getLabSlotsForDate,
  getMyLabBooking,
  listMyLabBookings,
  resumeLabPayment,
  setReportSharing,
  verifyLabPayment,
} from "../controllers/labBooking.controller.js";
import { downloadLabReceipt } from "../controllers/receipt.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();

router.get("/labs/:labId/slots", getLabSlotsForDate);
router.get("/:bookingId/report", requireAuth, downloadLabReport);

router.use(requireAuth, requireRole("patient"));
router.post("/", createLabBooking);
router.get("/", listMyLabBookings);
router.get("/:bookingId", getMyLabBooking);
router.get("/:bookingId/receipt", downloadLabReceipt);
router.post("/:bookingId/cancel", cancelMyLabBooking);
router.patch("/:bookingId/sharing", setReportSharing);
router.post("/:bookingId/payment", resumeLabPayment);
router.post("/:bookingId/payment/verify", verifyLabPayment);

export default router;
