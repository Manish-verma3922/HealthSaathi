import express from "express";
import { getPaymentConfig, handleRazorpayWebhook } from "../controllers/payment.controller.js";

const router = express.Router();
router.get("/config", getPaymentConfig);
router.post("/razorpay/webhook", handleRazorpayWebhook);

export default router;
