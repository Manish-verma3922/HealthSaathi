import express from "express";
import { cancelMyBooking, createBooking, listMyBookings, listServices } from "../controllers/homeCare.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.get("/services", listServices);
router.get("/bookings", requireAuth, requireRole("patient"), listMyBookings);
router.post("/bookings", requireAuth, requireRole("patient"), createBooking);
router.patch("/bookings/:bookingId/cancel", requireAuth, requireRole("patient"), cancelMyBooking);

export default router;
