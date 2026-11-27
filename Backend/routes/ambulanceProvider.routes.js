import express from "express";
import rateLimit from "express-rate-limit";
import {
  acceptOffer,
  addVehicle,
  completeTrip,
  crewCancelTrip,
  crewSafetyAlert,
  declineOffer,
  getProviderStatus,
  markCashCollected,
  markArrived,
  setVehicleOnline,
  startTrip,
  updateVehicle,
  updateVehicleLocation,
  uploadVehicleDocument,
} from "../controllers/ambulanceProvider.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
// Pickup codes are only 4 digits, so guessing attempts are capped.
const codeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many pickup code attempts. Please wait and try again." },
});

router.use(requireAuth, requireRole("ambulance_provider"));
router.get("/status", getProviderStatus);
router.post("/vehicles", addVehicle);
router.patch("/vehicles/:vehicleId", updateVehicle);
router.post("/vehicles/:vehicleId/documents", uploadVehicleDocument);
router.patch("/vehicles/:vehicleId/online", setVehicleOnline);
router.post("/vehicles/:vehicleId/location", updateVehicleLocation);
router.post("/offers/:bookingId/accept", acceptOffer);
router.post("/offers/:bookingId/decline", declineOffer);
router.patch("/trips/:bookingId/arrived", markArrived);
router.patch("/trips/:bookingId/start", codeLimiter, startTrip);
router.patch("/trips/:bookingId/complete", completeTrip);
router.patch("/trips/:bookingId/cancel", crewCancelTrip);
router.patch("/trips/:bookingId/cash", markCashCollected);
router.post("/trips/:bookingId/safety", crewSafetyAlert);

export default router;
