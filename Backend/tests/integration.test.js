// End-to-end API checks against a real MongoDB.
// Runs only when TEST_MONGODB_URI is set, e.g.
//   TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test
// A throwaway database is created and dropped for each run.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Medicine from "../models/Medicine.js";
import Pharmacy from "../models/Pharmacy.js";
import DoctorProfile from "../models/DoctorProfile.js";
import ServiceArea from "../models/ServiceArea.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";

let server;
let baseUrl;
let medicine;
let doctor;

const request = async (method, path, body, token) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

const patient = {
  fullName: "Integration Patient",
  email: "patient@example.com",
  mobile: "9876543210",
  password: "first-password",
  role: "patient",
  profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
};

before(async () => {
  if (skip) return;
  process.env.JWT_SECRET ||= "integration-test-secret-with-at-least-32-chars";
  process.env.NODE_ENV = "test";
  await mongoose.connect(baseUri, { dbName: `healthsathi_test_${Date.now()}` });
  const { default: app } = await import("../app.js");
  server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  await ServiceArea.create({ areaId: "gorakhpur", name: "Gorakhpur", latitude: 26.76, longitude: 83.37, radiusKm: 15 });
  const pharmacy = await Pharmacy.create({ name: "Test Pharmacy", address: "Station Road", stationId: "gorakhpur", latitude: 26.76, longitude: 83.37 });
  medicine = await Medicine.create({ name: "Paracetamol", brand: "Test", category: "Pain Relief", price: 35, originalPrice: 40, pharmacy: pharmacy._id, stockQuantity: 3 });
  doctor = await DoctorProfile.create({ name: "Dr. Test", registrationNumber: "T-1", specialization: "ENT", qualification: "MBBS", experience: 4, consultationFee: 400, isListed: true });
});

after(async () => {
  if (skip) return;
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("patient journey: register, order with stock reservation, cancel, appointment, password change", { skip }, async () => {
  const registered = await request("POST", "/auth/register", patient);
  assert.equal(registered.status, 201);
  assert.equal(registered.body.user.password, undefined);
  let token = registered.body.token;

  const tooMany = await request("POST", "/orders", {
    items: [{ medicineId: medicine._id, quantity: 4 }],
    delivery: { mode: "address", address: "12 Test Street, Gorakhpur", latitude: 26.77, longitude: 83.38 },
  }, token);
  assert.equal(tooMany.status, 409);

  const order = await request("POST", "/orders", {
    items: [{ medicineId: medicine._id, quantity: 2 }],
    delivery: { mode: "address", address: "12 Test Street, Gorakhpur", latitude: 26.77, longitude: 83.38 },
  }, token);
  assert.equal(order.status, 201);
  assert.equal(order.body.order.subtotal, 70);
  assert.equal((await Medicine.findById(medicine._id)).stockQuantity, 1);

  const cancelled = await request("PATCH", `/orders/${order.body.order._id}/cancel`, undefined, token);
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.order.status, "cancelled");
  assert.equal((await Medicine.findById(medicine._id)).stockQuantity, 3);
  assert.equal((await request("PATCH", `/orders/${order.body.order._id}/cancel`, undefined, token)).status, 409);

  const scheduledAt = new Date(Date.now() + 86_400_000).toISOString();
  const booked = await request("POST", "/appointments", { doctorId: doctor._id, scheduledAt }, token);
  assert.equal(booked.status, 201);
  assert.equal((await request("POST", "/appointments", { doctorId: doctor._id, scheduledAt }, token)).status, 409);
  const appointments = await request("GET", "/appointments", undefined, token);
  assert.equal(appointments.body.appointments[0].doctor.name, "Dr. Test");

  const wrong = await request("PATCH", "/auth/password", { currentPassword: "nope-nope", newPassword: "second-password" }, token);
  assert.equal(wrong.status, 401);
  const changed = await request("PATCH", "/auth/password", { currentPassword: patient.password, newPassword: "second-password" }, token);
  assert.equal(changed.status, 200);
  assert.equal((await request("GET", "/auth/me", undefined, token)).status, 401, "old token is revoked");
  token = changed.body.token;
  assert.equal((await request("GET", "/auth/me", undefined, token)).status, 200);
  assert.equal((await request("POST", "/auth/login", { email: patient.email, password: "second-password" })).status, 200);
});

test("registration ignores self-listing flags and enforces roles", { skip }, async () => {
  const registered = await request("POST", "/auth/register", {
    fullName: "Dr. Self Listed",
    email: "doctor@example.com",
    mobile: "9876500000",
    password: "doctor-password",
    role: "doctor",
    profile: { registrationNumber: "T-2", specialization: "ENT", qualification: "MBBS", experience: 2, consultationFee: 300, isListed: true },
  });
  assert.equal(registered.status, 201);
  const me = await request("GET", "/auth/me", undefined, registered.body.token);
  assert.equal(me.body.profile.isListed, false);
  assert.equal((await request("GET", "/orders", undefined, registered.body.token)).status, 403);
});

test("malformed JSON returns a clear 400", { skip }, async () => {
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not json",
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { message: "Request body must be valid JSON." });
});
