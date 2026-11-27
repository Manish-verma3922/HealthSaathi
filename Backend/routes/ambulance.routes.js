import express from "express";
import rateLimit from "express-rate-limit";
import {
  cancelMyBooking,
  createBooking,
  getAmbulanceInfo,
  getEstimate,
  getNearbyHospitals,
  getMyBooking,
  getSharedTracking,
  listMyBookings,
  rateBooking,
  renewShareLink,
  reportSafetyIssue,
  reportSharedSafetyIssue,
  startAmbulancePayment,
  stopSharing,
  verifyAmbulancePayment,
} from "../controllers/ambulance.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const limiter = (limit, windowMinutes, message) => rateLimit({
  windowMs: windowMinutes * 60 * 1000,
  limit,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message },
});

const router = express.Router();

// Public: fares, and the family tracking link (no sign-in; the secret link is the key).
router.get("/info", getAmbulanceInfo);
router.get("/hospitals", getNearbyHospitals);
router.get("/track/:token", limiter(240, 10, "Too many requests. Please wait a moment."), getSharedTracking);
router.post("/track/:token/safety", limiter(5, 15, "Too many alerts. If someone is in danger, call 112."), reportSharedSafetyIssue);

router.use(requireAuth, requireRole("patient"));
router.post("/estimate", getEstimate);
router.post("/bookings", limiter(10, 60, "Too many ambulance requests. In an emergency, call 108 or 112."), createBooking);
router.get("/bookings", listMyBookings);
router.get("/bookings/:bookingId", getMyBooking);
router.post("/bookings/:bookingId/cancel", cancelMyBooking);
router.post("/bookings/:bookingId/share", renewShareLink);
router.delete("/bookings/:bookingId/share", stopSharing);
router.post("/bookings/:bookingId/safety", limiter(10, 15, "Too many alerts. If you are in danger, call 112."), reportSafetyIssue);
router.post("/bookings/:bookingId/rating", rateBooking);
router.post("/bookings/:bookingId/payment", startAmbulancePayment);
router.post("/bookings/:bookingId/payment/verify", verifyAmbulancePayment);

export default router;
