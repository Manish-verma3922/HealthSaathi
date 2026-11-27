import express from "express";
import rateLimit from "express-rate-limit";
import {
  acceptDelivery,
  declineDelivery,
  getAvailableOrders,
  getDeliveryStatus,
  getDeliveryTracking,
  getMyDeliveries,
  markDelivered,
  markPickedUp,
  setAvailability,
  updateLocation,
} from "../controllers/delivery.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
// Delivery codes are only 4 digits, so guessing attempts are capped.
const codeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many delivery code attempts. Please wait and try again." },
});

router.use(requireAuth, requireRole("delivery_boy"));
router.get("/status", getDeliveryStatus);
router.patch("/availability", setAvailability);
router.post("/location", updateLocation);
router.get("/orders/available", getAvailableOrders);
router.get("/orders/mine", getMyDeliveries);
router.get("/orders/:orderId/tracking", getDeliveryTracking);
router.patch("/orders/:orderId/accept", acceptDelivery);
router.patch("/orders/:orderId/decline", declineDelivery);
router.patch("/orders/:orderId/pickup", markPickedUp);
router.patch("/orders/:orderId/deliver", codeLimiter, markDelivered);

export default router;
