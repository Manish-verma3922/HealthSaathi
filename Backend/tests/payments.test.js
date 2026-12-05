// Payment flows against a real MongoDB and a stand-in Razorpay API.
// Runs only when TEST_MONGODB_URI is set (see integration.test.js).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import http from "node:http";
import mongoose from "mongoose";
import Medicine from "../models/Medicine.js";
import Order from "../models/Order.js";
import Pharmacy from "../models/Pharmacy.js";
import ServiceArea from "../models/ServiceArea.js";
import User from "../models/User.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import DoctorProfile from "../models/DoctorProfile.js";
import Appointment from "../models/Appointment.js";
import { expireUnpaidOrders } from "../utils/payments.js";
import { expireUnpaidAppointments } from "../utils/appointmentPayments.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";
const KEY_SECRET = "test_key_secret";
const WEBHOOK_SECRET = "test_webhook_secret";
const home = { latitude: 26.77, longitude: 83.38 };

let api;
let razorpay;
let baseUrl;
let medicine;
let storeToken;
let patientToken;
const razorpayCalls = [];

const request = async (method, path, body, token, headers = {}) => {
  // Sign-ups in tests accept the Terms unless a test says otherwise.
  if (path === "/auth/register" && body && typeof body === "object" && body.acceptedTerms === undefined) body = { ...body, acceptedTerms: true };
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};
const listen = (server) => new Promise((resolve) => server.listen(0, () => resolve(server)));
const sign = (text, secret) => createHmac("sha256", secret).update(text).digest("hex");
const stock = async () => (await Medicine.findById(medicine._id)).stockQuantity;
const placeOrder = (paymentMethod, quantity = 1) => request("POST", "/orders", {
  items: [{ medicineId: medicine._id, quantity }],
  delivery: { mode: "address", address: "12 Test Street, Gorakhpur", ...home },
  paymentMethod,
}, patientToken);

before(async () => {
  if (skip) return;
  // A tiny Razorpay look-alike: creates orders and refunds and records each call.
  razorpay = await listen(http.createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      razorpayCalls.push({ path: req.url, body: JSON.parse(raw || "{}") });
      res.setHeader("Content-Type", "application/json");
      if (req.url === "/v1/orders") return res.end(JSON.stringify({ id: `order_rzp_${razorpayCalls.length}`, status: "created" }));
      if (req.url.endsWith("/refund")) return res.end(JSON.stringify({ id: "rfnd_1", status: "processed" }));
      res.statusCode = 404;
      return res.end("{}");
    });
  }));
  Object.assign(process.env, {
    JWT_SECRET: process.env.JWT_SECRET || "integration-test-secret-with-at-least-32-chars",
    NODE_ENV: "test",
    AUTH_RATE_LIMIT: "1000",
    // Most tests sign people up directly; the OTP flow has its own test.
    SIGNUP_VERIFICATION: "off",
    RAZORPAY_KEY_ID: "rzp_test_key",
    RAZORPAY_KEY_SECRET: KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
    RAZORPAY_API_URL: `http://127.0.0.1:${razorpay.address().port}/v1`,
  });
  await mongoose.connect(baseUri, { dbName: `healthsathi_pay_${Date.now()}` });
  const { default: app } = await import("../app.js");
  api = await listen(http.createServer(app));
  baseUrl = `http://127.0.0.1:${api.address().port}/api`;

  await ServiceArea.create({ areaId: "gorakhpur", name: "Gorakhpur", latitude: 26.76, longitude: 83.37, radiusKm: 15 });
  const owner = await User.create({ fullName: "Owner", email: "owner@pay.test", mobile: "9100000001", password: "owner-password", role: "medical_store" });
  const pharmacy = await Pharmacy.create({ name: "Pay Pharmacy", address: "Station Road", latitude: 26.766, longitude: 83.37, owner: owner._id });
  medicine = await Medicine.create({ name: "Paracetamol", brand: "T", category: "Pain Relief", price: 35, originalPrice: 40, pharmacy: pharmacy._id, stockQuantity: 10 });
  storeToken = (await request("POST", "/auth/login", { email: "owner@pay.test", password: "owner-password" })).body.token;
  patientToken = (await request("POST", "/auth/register", {
    fullName: "Pay Patient", email: "patient@pay.test", mobile: "9100000002", password: "patient-password", role: "patient",
    profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
  })).body.token;
});

after(async () => {
  if (skip) return;
  await new Promise((resolve) => api.close(resolve));
  await new Promise((resolve) => razorpay.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("online payment: hidden until paid, verified by signature, refunded on rejection", { skip }, async () => {
  assert.deepEqual((await request("GET", "/payments/config")).body, {
    methods: { cod: true, online: true }, razorpayKeyId: "rzp_test_key", delivery: { fee: 30, freeAbove: 499 },
  });

  const placed = await placeOrder("online", 2);
  assert.equal(placed.status, 201);
  assert.equal(placed.body.order.status, "payment_pending");
  // ₹70 of medicines + ₹30 delivery, sent in paise.
  assert.equal(placed.body.order.deliveryFee, 30);
  assert.equal(placed.body.order.total, 100);
  assert.equal(placed.body.checkout.amount, 10000, "the total is sent in paise");
  assert.equal(razorpayCalls.at(-1).body.amount, 10000);
  assert.equal(await stock(), 8, "stock is held while paying");
  const { razorpayOrderId } = placed.body.checkout;
  const orderId = placed.body.order._id;

  const storeView = await request("GET", "/store/orders", undefined, storeToken);
  assert.equal(storeView.body.count, 0, "pharmacy does not see unpaid online orders");

  const forged = await request("POST", `/orders/${orderId}/payment/verify`, { razorpayOrderId, razorpayPaymentId: "pay_1", signature: "bad" }, patientToken);
  assert.equal(forged.status, 400);

  const signature = sign(`${razorpayOrderId}|pay_1`, KEY_SECRET);
  const verified = await request("POST", `/orders/${orderId}/payment/verify`, { razorpayOrderId, razorpayPaymentId: "pay_1", signature }, patientToken);
  assert.equal(verified.status, 200);
  assert.equal(verified.body.order.status, "requested");
  assert.equal(verified.body.order.paymentStatus, "paid");

  // The webhook for the same payment arrives later and changes nothing.
  const event = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_1", order_id: razorpayOrderId } } } });
  assert.equal((await request("POST", "/payments/razorpay/webhook", event, undefined, { "X-Razorpay-Signature": "nope" })).status, 400);
  assert.equal((await request("POST", "/payments/razorpay/webhook", event, undefined, { "X-Razorpay-Signature": sign(event, WEBHOOK_SECRET) })).status, 200);
  assert.equal((await Order.findById(orderId)).paymentStatus, "paid");

  assert.equal((await request("GET", "/store/orders", undefined, storeToken)).body.count, 1, "paid order reaches the pharmacy");
  const rejected = await request("PATCH", `/store/orders/${orderId}/reject`, { reason: "Out of stock" }, storeToken);
  assert.equal(rejected.body.order.paymentStatus, "refunded");
  assert.equal(razorpayCalls.at(-1).path, "/v1/payments/pay_1/refund");
  assert.equal(razorpayCalls.at(-1).body.amount, 10000, "the whole amount paid is refunded");
  assert.equal(await stock(), 10);
});

test("webhook confirms a payment when the browser never returned", { skip }, async () => {
  const placed = await placeOrder("online");
  const { razorpayOrderId } = placed.body.checkout;
  const event = JSON.stringify({ event: "order.paid", payload: { payment: { entity: { id: "pay_2", order_id: razorpayOrderId } } } });
  await request("POST", "/payments/razorpay/webhook", event, undefined, { "X-Razorpay-Signature": sign(event, WEBHOOK_SECRET) });
  const order = await Order.findById(placed.body.order._id);
  assert.equal(order.status, "requested");
  assert.equal(order.payment.razorpayPaymentId, "pay_2");
  await request("PATCH", `/orders/${order._id}/cancel`, undefined, patientToken);
  assert.equal((await Order.findById(order._id)).paymentStatus, "refunded", "patient cancellation refunds too");
});

test("unpaid online orders expire and give their stock back", { skip }, async () => {
  const before = await stock();
  const placed = await placeOrder("online", 3);
  assert.equal(await stock(), before - 3);
  assert.equal((await request("POST", `/orders/${placed.body.order._id}/payment`, undefined, patientToken)).status, 200, "checkout can be reopened");
  await Order.updateOne({ _id: placed.body.order._id }, { $set: { "payment.expiresAt": new Date(Date.now() - 1000) } });
  await expireUnpaidOrders();
  assert.equal((await Order.findById(placed.body.order._id)).status, "cancelled");
  assert.equal(await stock(), before);
  assert.equal((await request("POST", `/orders/${placed.body.order._id}/payment`, undefined, patientToken)).status, 409);
});

test("cash on delivery needs the rider to confirm the cash", { skip }, async () => {
  const placed = await placeOrder("cod");
  assert.equal(placed.body.order.status, "requested");
  assert.equal(placed.body.checkout, undefined);
  await request("PATCH", `/store/orders/${placed.body.order._id}/accept`, undefined, storeToken);

  const rider = await User.create({ fullName: "Rider", email: "rider@pay.test", mobile: "9100000003", password: "rider-password", role: "delivery_boy" });
  await DeliveryBoyProfile.create({
    user: rider._id, address: "Rider Street", city: "Gorakhpur", state: "UP", pincode: "273001", drivingLicenseNumber: "DL-PAY",
    vehicleType: "bike", vehicleNumber: "UP53PAY", isApproved: true, isOnline: true,
    currentLocation: { latitude: 26.77, longitude: 83.37, updatedAt: new Date() },
  });
  const riderToken = (await request("POST", "/auth/login", { email: "rider@pay.test", password: "rider-password" })).body.token;
  const id = placed.body.order._id;
  await request("PATCH", `/delivery/orders/${id}/accept`, undefined, riderToken);
  await request("PATCH", `/delivery/orders/${id}/pickup`, undefined, riderToken);
  const code = placed.body.order.deliveryCode;
  const withoutCash = await request("PATCH", `/delivery/orders/${id}/deliver`, { code }, riderToken);
  assert.equal(withoutCash.status, 400);
  assert.match(withoutCash.body.message, /₹65/, "₹35 medicine + ₹30 delivery");
  const delivered = await request("PATCH", `/delivery/orders/${id}/deliver`, { code, cashCollected: true }, riderToken);
  assert.equal(delivered.body.order.paymentStatus, "paid");
});

test("online payment can be switched off", { skip }, async () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_ID;
  try {
    assert.equal((await request("GET", "/payments/config")).body.methods.online, false);
    assert.equal((await placeOrder("online")).status, 422);
  } finally {
    process.env.RAZORPAY_KEY_ID = keyId;
  }
});

// ---------- Consultation fees ----------

const everyDay = { slotMinutes: 30, weekly: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: "06:00", end: "22:00" })) };
const tomorrowIst = () => new Date(Date.now() + 86_400_000 + 330 * 60_000).toISOString().slice(0, 10);
let doctorToken;
let doctorProfile;
const freeSlots = async () =>
  (await request("GET", `/doctors/${doctorProfile._id}/slots?date=${tomorrowIst()}`)).body.slots.filter((slot) => slot.isAvailable);
const book = async (consultationMode, slot) => request("POST", "/appointments", {
  doctorId: doctorProfile._id, scheduledAt: slot.startsAt, consultationMode,
}, patientToken);
const doctorSees = async () => (await request("GET", "/doctor/appointments", undefined, doctorToken)).body.appointments;

test("online consultations are paid before the doctor sees them and refunded when declined", { skip }, async () => {
  const doctorUser = await User.create({ fullName: "Dr. Pay", email: "doctor@pay.test", mobile: "9100000009", password: "doctor-password", role: "doctor" });
  doctorProfile = await DoctorProfile.create({
    user: doctorUser._id, name: "Dr. Pay", registrationNumber: "PAY-1", specialization: "General", qualification: "MBBS",
    experience: 5, consultationFee: 499, isListed: true, availability: everyDay,
  });
  doctorToken = (await request("POST", "/auth/login", { email: "doctor@pay.test", password: "doctor-password" })).body.token;

  const [slot] = await freeSlots();
  const booked = await book("online", slot);
  assert.equal(booked.status, 201);
  assert.equal(booked.body.appointment.status, "payment_pending");
  assert.equal(booked.body.appointment.fee, 499);
  assert.equal(booked.body.checkout.amount, 49900, "fee is sent in paise");
  assert.equal(razorpayCalls.at(-1).body.receipt, `appt_${booked.body.appointment._id}`);
  assert.equal((await doctorSees()).length, 0, "the doctor does not see unpaid requests");
  assert.ok(!(await freeSlots()).some((free) => free.startsAt === slot.startsAt), "the slot is held while paying");
  assert.equal((await book("online", slot)).status, 409, "nobody else can take the held slot");

  const id = booked.body.appointment._id;
  const { razorpayOrderId } = booked.body.checkout;
  const forged = await request("POST", `/appointments/${id}/payment/verify`, { razorpayOrderId, razorpayPaymentId: "pay_appt_1", signature: "bad" }, patientToken);
  assert.equal(forged.status, 400);
  const verified = await request("POST", `/appointments/${id}/payment/verify`, {
    razorpayOrderId, razorpayPaymentId: "pay_appt_1", signature: sign(`${razorpayOrderId}|pay_appt_1`, KEY_SECRET),
  }, patientToken);
  assert.equal(verified.status, 200);
  assert.equal(verified.body.appointment.status, "requested");
  assert.equal(verified.body.appointment.paymentStatus, "paid");
  assert.equal((await doctorSees()).length, 1, "paid request reaches the doctor");

  const declined = await request("PATCH", `/doctor/appointments/${id}/reject`, { reason: "On leave" }, doctorToken);
  assert.equal(declined.body.appointment.paymentStatus, "refunded");
  assert.equal(razorpayCalls.at(-1).path, "/v1/payments/pay_appt_1/refund");
  assert.equal(razorpayCalls.at(-1).body.amount, 49900);

  // Clinic visits are paid to the doctor directly.
  const [clinicSlot] = await freeSlots();
  const clinic = await book("in_person", clinicSlot);
  assert.equal(clinic.body.appointment.status, "requested");
  assert.equal(clinic.body.appointment.paymentMethod, "direct");
  assert.equal(clinic.body.checkout, undefined);
  await request("PATCH", `/appointments/${clinic.body.appointment._id}/cancel`, undefined, patientToken);
});

test("instant consult: paid through the webhook, refunded when the patient cancels", { skip }, async () => {
  await request("PATCH", "/doctor/instant", { isAvailable: true }, doctorToken);
  const asked = await request("POST", "/appointments/instant", { doctorId: doctorProfile._id }, patientToken);
  assert.equal(asked.status, 201);
  assert.equal(asked.body.appointment.status, "payment_pending");
  // Starting again drops the unpaid request instead of blocking the patient.
  const again = await request("POST", "/appointments/instant", { doctorId: doctorProfile._id }, patientToken);
  assert.equal(again.status, 201);
  assert.equal((await Appointment.findById(asked.body.appointment._id)).status, "cancelled");

  const { razorpayOrderId } = again.body.checkout;
  const event = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_instant", order_id: razorpayOrderId } } } });
  assert.equal((await request("POST", "/payments/razorpay/webhook", event, undefined, { "X-Razorpay-Signature": sign(event, WEBHOOK_SECRET) })).status, 200);
  const paid = await Appointment.findById(again.body.appointment._id);
  assert.equal(paid.status, "requested");
  assert.ok(paid.requestExpiresAt > new Date(Date.now() + 2 * 60_000), "the doctor's reply window starts after payment");

  const cancelled = await request("PATCH", `/appointments/${paid._id}/cancel`, undefined, patientToken);
  assert.equal(cancelled.body.appointment.paymentStatus, "refunded");
  await request("PATCH", "/doctor/instant", { isAvailable: false }, doctorToken);
});

test("unpaid consultations release their slot", { skip }, async () => {
  const [slot] = await freeSlots();
  const booked = await book("online", slot);
  const id = booked.body.appointment._id;
  assert.equal((await request("POST", `/appointments/${id}/payment`, undefined, patientToken)).status, 200, "checkout can be reopened");
  await Appointment.updateOne({ _id: id }, { $set: { "payment.expiresAt": new Date(Date.now() - 1000) } });
  await expireUnpaidAppointments();
  assert.equal((await Appointment.findById(id)).status, "cancelled");
  assert.ok((await freeSlots()).some((free) => free.startsAt === slot.startsAt), "the slot is free again");
  assert.equal((await request("POST", `/appointments/${id}/payment`, undefined, patientToken)).status, 409);
});

test("delivery is free above the threshold and receipts are available", { skip }, async () => {
  const placed = await placeOrder("cod", 1);
  const receipt = await fetch(`${baseUrl}/orders/${placed.body.order._id}/receipt`, { headers: { Authorization: `Bearer ${patientToken}` } });
  assert.equal(receipt.headers.get("content-type"), "application/pdf");
  assert.equal(Buffer.from(await receipt.arrayBuffer()).subarray(0, 5).toString(), "%PDF-");
  assert.equal((await fetch(`${baseUrl}/orders/${placed.body.order._id}/receipt`, { headers: { Authorization: `Bearer ${storeToken}` } })).status, 403);
  await request("PATCH", `/orders/${placed.body.order._id}/cancel`, undefined, patientToken);

  process.env.FREE_DELIVERY_ABOVE = "50";
  try {
    const big = await placeOrder("cod", 2);
    assert.equal(big.body.order.deliveryFee, 0, "₹70 is above the ₹50 threshold");
    assert.equal(big.body.order.total, 70);
    await request("PATCH", `/orders/${big.body.order._id}/cancel`, undefined, patientToken);
  } finally {
    delete process.env.FREE_DELIVERY_ABOVE;
  }
});
