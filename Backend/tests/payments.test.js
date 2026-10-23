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
import { expireUnpaidOrders } from "../utils/payments.js";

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
    SIGNUP_VERIFICATION: "",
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
  assert.deepEqual((await request("GET", "/payments/config")).body, { methods: { cod: true, online: true }, razorpayKeyId: "rzp_test_key" });

  const placed = await placeOrder("online", 2);
  assert.equal(placed.status, 201);
  assert.equal(placed.body.order.status, "payment_pending");
  assert.equal(placed.body.checkout.amount, 7000, "amount is sent in paise");
  assert.equal(razorpayCalls.at(-1).body.amount, 7000);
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
  assert.equal(razorpayCalls.at(-1).body.amount, 7000);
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
  assert.match(withoutCash.body.message, /₹35/);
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
