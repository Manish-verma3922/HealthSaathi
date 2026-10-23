import { api } from "../api/client";

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";
let scriptPromise;

const loadScript = () => {
  if (window.Razorpay) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = undefined;
      reject(new Error("Could not load the payment window. Check your internet connection and try again."));
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
};

// Opens Razorpay Checkout for a pending order and confirms the payment with our API.
// Resolves with the paid order; rejects with a readable message if the customer
// closes the window or the payment fails (the order stays payable until it expires).
export const payForOrder = async ({ orderId, checkout, token }) => {
  await loadScript();
  const response = await new Promise((resolve, reject) => {
    const razorpay = new window.Razorpay({
      key: checkout.keyId,
      order_id: checkout.razorpayOrderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: "Health Saathi",
      description: "Medicine order",
      prefill: checkout.prefill,
      theme: { color: "#1d4ed8" },
      handler: resolve,
      modal: {
        ondismiss: () => reject(new Error("Payment was not completed. You can pay from My Orders within 30 minutes.")),
      },
    });
    razorpay.on("payment.failed", (event) =>
      reject(new Error(event.error?.description || "Payment failed. Please try again.")));
    razorpay.open();
  });
  const { order } = await api.post(`/orders/${orderId}/payment/verify`, {
    razorpayOrderId: response.razorpay_order_id,
    razorpayPaymentId: response.razorpay_payment_id,
    signature: response.razorpay_signature,
  }, { token });
  return order;
};

// Reopens checkout for an order that is still waiting for payment.
export const resumePayment = async ({ orderId, token }) => {
  const { checkout } = await api.post(`/orders/${orderId}/payment`, undefined, { token });
  return payForOrder({ orderId, checkout, token });
};
