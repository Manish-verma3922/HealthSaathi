import express from "express";
import {
  acceptStoreOrder,
  getMyPharmacy,
  getStoreOrders,
  getStoreOrderTracking,
  loadMyPharmacy,
  rejectStoreOrder,
} from "../controllers/store.controller.js";
import {
  addInventoryItem,
  adjustInventoryStock,
  getInventory,
  updateInventoryItem,
  updateMyPharmacy,
} from "../controllers/inventory.controller.js";
import { declineRxRequest, listStoreRxRequests, quoteRxRequest } from "../controllers/rxRequest.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("medical_store"), loadMyPharmacy);
router.get("/pharmacy", getMyPharmacy);
router.patch("/pharmacy", updateMyPharmacy);
router.get("/medicines", getInventory);
router.post("/medicines", addInventoryItem);
router.patch("/medicines/:medicineId", updateInventoryItem);
router.patch("/medicines/:medicineId/stock", adjustInventoryStock);
router.get("/orders", getStoreOrders);
router.get("/orders/:orderId/tracking", getStoreOrderTracking);
router.patch("/orders/:orderId/accept", acceptStoreOrder);
router.patch("/orders/:orderId/reject", rejectStoreOrder);
router.get("/rx-requests", listStoreRxRequests);
router.post("/rx-requests/:requestId/quote", quoteRxRequest);
router.patch("/rx-requests/:requestId/decline", declineRxRequest);

export default router;
