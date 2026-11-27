// Cash that riders collect on cash-on-delivery orders: tracking, the holding limit, and
// admins recording the handover. Runs only when TEST_MONGODB_URI is set.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import Medicine from "../models/Medicine.js";
import Order from "../models/Order.js";
import Pharmacy from "../models/Pharmacy.js";
import User from "../models/User.js";
import { createAccessToken } from "../utils/auth.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";

let server;
let baseUrl;
const tokens = {};
const ids = {};

const request = async (method, path, body, token) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
};

before(async () => {
  if (skip) return;
  Object.assign(process.env, {
    JWT_SECRET: process.env.JWT_SECRET || "integration-test-secret-with-at-least-32-chars",
    NODE_ENV: "test",
    API_RATE_LIMIT: "100000",
    RIDER_CASH_LIMIT: "5000",
  });
  await mongoose.connect(baseUri, { dbName: `healthsathi_ridercash_${Date.now()}` });
  const { default: app } = await import("../app.js");
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const admin = await User.create({ fullName: "Cash Admin", email: "cash-admin@example.com", mobile: "9222200001", password: "cash-password", role: "admin" });
  const rider = await User.create({ fullName: "Cash Rider", email: "cash-rider@example.com", mobile: "9222200002", password: "cash-password", role: "delivery_boy" });
  const customer = await User.create({ fullName: "Cash Customer", email: "cash-customer@example.com", mobile: "9222200003", password: "cash-password", role: "patient" });
  tokens.admin = createAccessToken(admin);
  tokens.rider = createAccessToken(rider);
  ids.rider = rider._id;

  await DeliveryBoyProfile.create({
    user: rider._id, address: "Golghar", city: "Gorakhpur", state: "UP", pincode: "273001",
    drivingLicenseNumber: "CASH-DL-1", vehicleType: "bike", vehicleNumber: "UP53 C 1",
    isApproved: true, isOnline: true, currentLocation: { latitude: 26.76, longitude: 83.37, updatedAt: new Date() },
  });
  const pharmacy = await Pharmacy.create({ name: "Cash Pharmacy", address: "Golghar", latitude: 26.761, longitude: 83.371 });
  const medicine = await Medicine.create({ name: "Cash Tablet", brand: "Test", category: "General", price: 100, originalPrice: 100, stockQuantity: 50, pharmacy: pharmacy._id });
  const item = { medicine: medicine._id, name: "Cash Tablet", quantity: 1, unitPrice: 100, lineTotal: 100 };
  const base = { customer: customer._id, pharmacy: pharmacy._id, items: [item], delivery: { mode: "address", address: "12 Test Street, Gorakhpur" } };

  // Two delivered cash orders: ₹2600 each, ₹5200 collected (over the ₹5000 limit).
  await Order.create([1, 2].map(() => ({
    ...base, subtotal: 2600, total: 2600, status: "delivered", deliveredAt: new Date(), deliveryPartner: rider._id,
    paymentMethod: "cod", paymentStatus: "paid", payment: { cashCollectedAt: new Date() },
  })));
  // Waiting for a rider: one cash order and one prepaid order.
  const [cod, online] = await Order.create([
    { ...base, subtotal: 100, total: 130, status: "accepted", acceptedAt: new Date(), paymentMethod: "cod" },
    { ...base, subtotal: 100, total: 130, status: "accepted", acceptedAt: new Date(), paymentMethod: "online", paymentStatus: "paid" },
  ]);
  ids.cod = cod._id;
  ids.online = online._id;
});

after(async () => {
  if (skip) return;
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await new Promise((resolve) => server.close(resolve));
});

test("a rider over the cash limit sees and gets only prepaid orders", { skip }, async () => {
  const status = await request("GET", "/delivery/status", undefined, tokens.rider);
  assert.equal(status.status, 200);
  assert.deepEqual(
    { collected: status.body.cash.collected, inHand: status.body.cash.inHand, overLimit: status.body.cash.overLimit },
    { collected: 5200, inHand: 5200, overLimit: true },
  );
  assert.match(status.body.cashMessage, /Hand it over/);

  const available = await request("GET", "/delivery/orders/available", undefined, tokens.rider);
  assert.deepEqual(available.body.orders.map((order) => String(order._id)), [String(ids.online)]);

  const refused = await request("PATCH", `/delivery/orders/${ids.cod}/accept`, undefined, tokens.rider);
  assert.equal(refused.status, 409);
  assert.match(refused.body.message, /₹5200/);
});

test("admins record the cash handover, which lifts the limit", { skip }, async () => {
  const tooMuch = await request("POST", "/admin/cash-deposits", { userId: String(ids.rider), amount: 6000 }, tokens.admin);
  assert.equal(tooMuch.status, 422);
  const notRider = await request("POST", "/admin/cash-deposits", { userId: String(ids.rider), amount: 10 }, tokens.rider);
  assert.equal(notRider.status, 403);

  const earningsBefore = await request("GET", "/admin/earnings?period=all", undefined, tokens.admin);
  assert.equal(earningsBefore.body.cashWithRiders, 5200);
  assert.equal(earningsBefore.body.partners.find((p) => String(p.user._id) === String(ids.rider)).cashInHand, 5200);

  // Take the prepaid order out of the way so the rider is free for the cash order.
  await Order.updateOne({ _id: ids.online }, { $set: { status: "cancelled" } });
  const recorded = await request("POST", "/admin/cash-deposits", { userId: String(ids.rider), amount: 5200, reference: "UPI 123" }, tokens.admin);
  assert.equal(recorded.status, 201);
  assert.equal(recorded.body.cash.inHand, 0);

  const mine = await request("GET", "/earnings/me?period=all", undefined, tokens.rider);
  assert.deepEqual({ deposited: mine.body.cash.deposited, inHand: mine.body.cash.inHand }, { deposited: 5200, inHand: 0 });
  assert.equal(mine.body.deposits[0].reference, "UPI 123");

  // Recording the handover re-runs auto-assignment, so the waiting cash order now goes to the rider.
  const end = Date.now() + 3000;
  let order = await Order.findById(ids.cod).lean();
  while (order.status === "accepted" && Date.now() < end) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    order = await Order.findById(ids.cod).lean();
  }
  assert.equal(order.status, "assigned");
  assert.equal(String(order.deliveryPartner), String(ids.rider));
});
