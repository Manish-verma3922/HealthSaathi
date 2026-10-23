// Minimal Razorpay client over its REST API (https://razorpay.com/docs/api/).
// Online payment is switched off until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set.
import { createHmac, timingSafeEqual } from "node:crypto";

const apiUrl = () => (process.env.RAZORPAY_API_URL || "https://api.razorpay.com/v1").replace(/\/+$/, "");

export const isOnlinePaymentEnabled = () =>
  Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

export const publicKeyId = () => process.env.RAZORPAY_KEY_ID || "";

const call = async (method, path, body) => {
  const credentials = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const response = await fetch(`${apiUrl()}${path}`, {
    method,
    headers: { Authorization: `Basic ${credentials}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload?.error?.description || `Razorpay responded with ${response.status}`);
    error.status = 502;
    throw error;
  }
  return payload;
};

// Amounts are in rupees here and converted to paise for Razorpay.
export const createPaymentOrder = ({ amount, receipt, notes }) =>
  call("POST", "/orders", { amount: Math.round(amount * 100), currency: "INR", receipt, notes });

export const refundPayment = (paymentId, amount) =>
  call("POST", `/payments/${paymentId}/refund`, { amount: Math.round(amount * 100), speed: "normal" });

const safeEqual = (expected, received) => {
  const a = Buffer.from(expected);
  const b = Buffer.from(String(received || ""));
  return a.length === b.length && timingSafeEqual(a, b);
};

// Checkout success callback: signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret).
export const isValidCheckoutSignature = ({ razorpayOrderId, razorpayPaymentId, signature }) =>
  safeEqual(
    createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "").update(`${razorpayOrderId}|${razorpayPaymentId}`).digest("hex"),
    signature,
  );

// Webhook: X-Razorpay-Signature = HMAC_SHA256(raw body, webhook secret).
export const isValidWebhookSignature = (rawBody, signature) =>
  Boolean(process.env.RAZORPAY_WEBHOOK_SECRET) &&
  safeEqual(createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest("hex"), signature);
