import express from "express";
import { getMyWallet } from "../controllers/wallet.controller.js";
import { checkCouponCode, listOffers } from "../controllers/coupon.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

// Mounted at /api: wallet, and coupon codes for medicine orders.
const router = express.Router();
router.get("/wallet", requireAuth, requireRole("patient"), getMyWallet);
router.get("/coupons", listOffers);
router.post("/coupons/check", requireAuth, requireRole("patient"), checkCouponCode);

export default router;
