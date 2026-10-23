import express from "express";
import {
  acceptStoreOrder,
  getMyPharmacy,
  getStoreOrders,
  getStoreOrderTracking,
  loadMyPharmacy,
  rejectStoreOrder,
} from "../controllers/store.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("medical_store"), loadMyPharmacy);
router.get("/pharmacy", getMyPharmacy);
router.get("/orders", getStoreOrders);
router.get("/orders/:orderId/tracking", getStoreOrderTracking);
router.patch("/orders/:orderId/accept", acceptStoreOrder);
router.patch("/orders/:orderId/reject", rejectStoreOrder);

export default router;
