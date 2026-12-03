import express from "express";
import {
  createOrder,
  getMyOrders,
  getMyOrder,
  getMyOrderTracking,
  cancelMyOrder,
  resumeMyPayment,
  verifyMyPayment,
  downloadMyReceipt,
} from "../controllers/order.controller.js";
import { reportOrderIssue } from "../controllers/orderIssue.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", getMyOrders);
router.post("/", createOrder);
router.get("/:orderId", getMyOrder);
router.get("/:orderId/tracking", getMyOrderTracking);
router.patch("/:orderId/cancel", cancelMyOrder);
router.post("/:orderId/payment", resumeMyPayment);
router.post("/:orderId/payment/verify", verifyMyPayment);
router.get("/:orderId/receipt", downloadMyReceipt);
router.post("/:orderId/issue", reportOrderIssue);

export default router;
