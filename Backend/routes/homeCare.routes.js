import express from "express";
import {
  cancelMyBooking, createBooking, listMyBookings, listServices,
  partnerCompleteBooking, partnerListBookings, partnerSetAvailability, partnerSummary,
} from "../controllers/homeCare.controller.js";
import { downloadHomeCareReceipt } from "../controllers/receipt.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.get("/services", listServices);
router.get("/bookings", requireAuth, requireRole("patient"), listMyBookings);
router.post("/bookings", requireAuth, requireRole("patient"), createBooking);
router.patch("/bookings/:bookingId/cancel", requireAuth, requireRole("patient"), cancelMyBooking);
router.get("/bookings/:bookingId/receipt", requireAuth, requireRole("patient"), downloadHomeCareReceipt);

// Home care partners (nurses, physiotherapists, caregivers, agencies).
const partner = [requireAuth, requireRole("home_care_provider")];
router.get("/partner/me", ...partner, partnerSummary);
router.patch("/partner/availability", ...partner, partnerSetAvailability);
router.get("/partner/bookings", ...partner, partnerListBookings);
router.patch("/partner/bookings/:bookingId/complete", ...partner, partnerCompleteBooking);

export default router;
