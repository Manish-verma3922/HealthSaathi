import express from "express";
import {
  getLabStatus,
  listLabBookings,
  removeOffering,
  updateLabBooking,
  updateLabSettings,
  uploadLabReport,
  upsertOffering,
} from "../controllers/labPartner.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("lab_partner"));

router.get("/status", getLabStatus);
router.patch("/settings", updateLabSettings);
router.put("/offerings/:testId", upsertOffering);
router.delete("/offerings/:testId", removeOffering);
router.get("/bookings", listLabBookings);
router.patch("/bookings/:bookingId", updateLabBooking);
router.post("/bookings/:bookingId/report", uploadLabReport);

export default router;
