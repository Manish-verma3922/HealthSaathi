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

// Opens Razorpay Checkout and resolves with Razorpay's success response. Rejects with a
// readable message if the window is closed (`dismissMessage`) or the payment fails.
const openCheckout = async (checkout, { description, dismissMessage }) => {
  await loadScript();
  return new Promise((resolve, reject) => {
    const razorpay = new window.Razorpay({
      key: checkout.keyId,
      order_id: checkout.razorpayOrderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: "Health Saathi",
      description,
      prefill: checkout.prefill,
      theme: { color: "#1d4ed8" },
      handler: resolve,
      modal: { ondismiss: () => reject(new Error(dismissMessage)) },
    });
    razorpay.on("payment.failed", (event) =>
      reject(new Error(event.error?.description || "Payment failed. Please try again.")));
    razorpay.open();
  });
};

const verificationBody = (response) => ({
  razorpayOrderId: response.razorpay_order_id,
  razorpayPaymentId: response.razorpay_payment_id,
  signature: response.razorpay_signature,
});

// Pays for a pending medicine order and confirms the payment with our API.
// Resolves with the paid order (the order stays payable until it expires).
export const payForOrder = async ({ orderId, checkout, token }) => {
  const response = await openCheckout(checkout, {
    description: "Medicine order",
    dismissMessage: "Payment was not completed. You can pay from My Orders within 30 minutes.",
  });
  const { order } = await api.post(`/orders/${orderId}/payment/verify`, verificationBody(response), { token });
  return order;
};

// Reopens checkout for an order that is still waiting for payment.
export const resumePayment = async ({ orderId, token }) => {
  const { checkout } = await api.post(`/orders/${orderId}/payment`, undefined, { token });
  return payForOrder({ orderId, checkout, token });
};

// Pays the consultation fee and sends the request to the doctor.
// Resolves with { appointment, message } from our API.
export const payForAppointment = async ({ appointmentId, checkout, token, isInstant = false }) => {
  const response = await openCheckout(checkout, {
    description: "Doctor consultation fee",
    dismissMessage: isInstant
      ? "Payment was not completed, so the doctor was not called. Tap Consult now to try again."
      : "Payment was not completed. Your slot is held for 15 minutes — pay from My Appointments.",
  });
  return api.post(`/appointments/${appointmentId}/payment/verify`, verificationBody(response), { token });
};

// Reopens checkout for a consultation that is still waiting for payment.
export const resumeAppointmentPayment = async ({ appointmentId, token }) => {
  const { checkout } = await api.post(`/appointments/${appointmentId}/payment`, undefined, { token });
  return payForAppointment({ appointmentId, checkout, token });
};

// Pays for a lab test booking and sends it to the lab. Resolves with { booking, message }.
export const payForLabBooking = async ({ bookingId, checkout, token }) => {
  const response = await openCheckout(checkout, {
    description: "Lab tests",
    dismissMessage: "Payment was not completed. You can pay from My lab bookings within 30 minutes.",
  });
  return api.post(`/lab-bookings/${bookingId}/payment/verify`, verificationBody(response), { token });
};

export const resumeLabPayment = async ({ bookingId, token }) => {
  const { checkout } = await api.post(`/lab-bookings/${bookingId}/payment`, undefined, { token });
  return payForLabBooking({ bookingId, checkout, token });
};

// Pays the fixed ambulance fare online after the trip.
export const payAmbulanceFare = async ({ bookingId, token }) => {
  const { checkout } = await api.post(`/ambulance/bookings/${bookingId}/payment`, undefined, { token });
  const response = await openCheckout(checkout, {
    description: "Ambulance fare",
    dismissMessage: "Payment was not completed. You can pay online later or pay the crew in cash.",
  });
  return api.post(`/ambulance/bookings/${bookingId}/payment/verify`, verificationBody(response), { token });
};
