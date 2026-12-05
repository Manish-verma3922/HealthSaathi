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
import Appointment from "../models/Appointment.js";
import User from "../models/User.js";
import Order from "../models/Order.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import { hashAdminCode } from "../utils/adminCode.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";

let server;
let baseUrl;
let medicine;
let doctor;

// Open every day, 06:00–22:00 IST, so tests always find a future slot.
const everyDay = { slotMinutes: 30, weekly: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: "06:00", end: "22:00" })) };
const tomorrowIst = () => new Date(Date.now() + 86_400_000 + 330 * 60_000).toISOString().slice(0, 10);

const request = async (method, path, body, token) => {
  // Sign-ups in tests accept the Terms unless a test says otherwise.
  if (path === "/auth/register" && body && typeof body === "object" && body.acceptedTerms === undefined) body = { ...body, acceptedTerms: true };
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
  process.env.AUTH_RATE_LIMIT ||= "1000";
  process.env.ADMIN_LOGIN_RATE_LIMIT ||= "1000";
  process.env.API_RATE_LIMIT ||= "100000";
  // Most tests sign people up directly; the OTP flow has its own test below.
  process.env.SIGNUP_VERIFICATION = "off";
  await mongoose.connect(baseUri, { dbName: `healthsathi_test_${Date.now()}` });
  const { default: app } = await import("../app.js");
  server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  await ServiceArea.create({ areaId: "gorakhpur", name: "Gorakhpur", latitude: 26.76, longitude: 83.37, radiusKm: 15 });
  const pharmacy = await Pharmacy.create({ name: "Test Pharmacy", address: "Station Road", stationId: "gorakhpur", latitude: 26.76, longitude: 83.37 });
  medicine = await Medicine.create({ name: "Paracetamol", brand: "Test", category: "Pain Relief", price: 35, originalPrice: 40, pharmacy: pharmacy._id, stockQuantity: 3 });
  doctor = await DoctorProfile.create({ name: "Dr. Test", registrationNumber: "T-1", specialization: "ENT", qualification: "MBBS", experience: 4, consultationFee: 400, isListed: true, availability: everyDay });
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

  const offSlot = new Date(Date.now() + 86_400_000).toISOString();
  assert.equal((await request("POST", "/appointments", { doctorId: doctor._id, scheduledAt: offSlot }, token)).status, 400, "only real slots can be booked");
  const slots = await request("GET", `/doctors/${doctor._id}/slots?date=${tomorrowIst()}`);
  const scheduledAt = slots.body.slots.find((slot) => slot.isAvailable).startsAt;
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

test("store owners manage only their own inventory", { skip }, async () => {
  const owner = await request("POST", "/auth/register", {
    fullName: "Store Owner",
    email: "store@example.com",
    mobile: "9876511111",
    password: "store-password",
    role: "medical_store",
    profile: { storeName: "Test Pharmacy", drugLicenseNumber: "DL-1", storeAddress: "Station Road, Gorakhpur", city: "Gorakhpur", state: "UP", pincode: "273001" },
  });
  const token = owner.body.token;
  assert.equal((await request("GET", "/store/medicines", undefined, token)).status, 404, "no pharmacy linked yet");
  await Pharmacy.updateOne({ _id: medicine.pharmacy }, { $set: { owner: owner.body.user._id } });

  const missing = await request("POST", "/store/medicines", { name: "Cough Syrup" }, token);
  assert.equal(missing.status, 400);
  const badMrp = await request("POST", "/store/medicines", { name: "Cough Syrup", brand: "Test", category: "Cold & Fever", price: 90, originalPrice: 80 }, token);
  assert.equal(badMrp.status, 400);

  const added = await request("POST", "/store/medicines", {
    name: "Cough Syrup", brand: "Test", category: "Cold & Fever", price: 90, originalPrice: 110, stockQuantity: 5, packSize: "100 ml",
  }, token);
  assert.equal(added.status, 201);
  const syrupId = added.body.medicine._id;
  assert.equal((await request("POST", "/store/medicines", { name: "cough syrup", brand: "X", category: "Y", price: 1, packSize: "100 ml" }, token)).status, 409);

  const restocked = await request("PATCH", `/store/medicines/${syrupId}/stock`, { change: 10 }, token);
  assert.equal(restocked.body.medicine.stockQuantity, 15);
  assert.equal((await request("PATCH", `/store/medicines/${syrupId}/stock`, { change: -20 }, token)).status, 409);

  const hidden = await request("PATCH", `/store/medicines/${syrupId}`, { isActive: false, price: 85 }, token);
  assert.equal(hidden.body.medicine.isActive, false);
  assert.equal(hidden.body.medicine.price, 85);
  const catalogue = await request("GET", "/medicines?search=cough");
  assert.equal(catalogue.body.count, 0, "hidden medicines leave the public catalogue");

  const inventory = await request("GET", "/store/medicines", undefined, token);
  assert.equal(inventory.body.count, 2);

  const other = await Medicine.create({ name: "Other", brand: "B", category: "C", price: 1, originalPrice: 1, pharmacy: new mongoose.Types.ObjectId() });
  assert.equal((await request("PATCH", `/store/medicines/${other._id}`, { price: 2 }, token)).status, 404);
  assert.equal((await request("PATCH", `/store/medicines/${other._id}/stock`, { change: 5 }, token)).status, 409);
});

test("admins verify stores and riders, manage areas, and block users", { skip }, async () => {
  const adminCode = "HSA-TEST-CODE-2345";
  await User.create({
    fullName: "Admin", email: "admin@example.com", mobile: "9000009999", password: "admin-password", role: "admin",
    adminCodeHash: await hashAdminCode(adminCode),
  });
  assert.equal((await request("POST", "/auth/login", { email: "admin@example.com", password: "admin-password" })).status, 403, "admins cannot use the normal login");
  const admin = (await request("POST", "/auth/admin/login", { email: "admin@example.com", password: "admin-password", accessCode: adminCode })).body.token;
  assert.equal((await request("GET", "/auth/me", undefined, admin)).status, 200, "admins have no role profile");

  const blockedRegistration = await request("POST", "/auth/register", {
    fullName: "Sneaky", email: "sneaky@example.com", mobile: "9000008888", password: "sneaky-pass", role: "admin",
  });
  assert.equal(blockedRegistration.status, 400, "nobody can register as admin");

  const store = await request("POST", "/auth/register", {
    fullName: "New Store", email: "newstore@example.com", mobile: "9876522222", password: "store-password", role: "medical_store",
    profile: { storeName: "New Care Pharmacy", drugLicenseNumber: "DL-NEW", storeAddress: "Civil Lines", city: "Gorakhpur", state: "UP", pincode: "273001" },
  });
  assert.equal((await request("GET", "/admin/overview", undefined, store.body.token)).status, 403, "non-admins are refused");

  const overview = await request("GET", "/admin/overview", undefined, admin);
  assert.ok(overview.body.pending.stores >= 1);
  const pendingStores = await request("GET", "/admin/stores?status=pending", undefined, admin);
  const storeProfile = pendingStores.body.stores.find((item) => item.storeName === "New Care Pharmacy");
  assert.equal(storeProfile.pharmacy, null);

  const outside = await request("POST", `/admin/stores/${storeProfile._id}/approve`, { latitude: 28.61, longitude: 77.2 }, admin);
  assert.equal(outside.status, 422, "stores must sit inside a service area");
  const approved = await request("POST", `/admin/stores/${storeProfile._id}/approve`, { latitude: 26.765, longitude: 83.37 }, admin);
  assert.equal(approved.status, 200);
  assert.equal(approved.body.pharmacy.isActive, true);
  assert.equal((await request("GET", "/store/medicines", undefined, store.body.token)).status, 200, "store is now linked");
  const nearby = await request("GET", "/pharmacies?latitude=26.77&longitude=83.38");
  assert.ok(nearby.body.pharmacies.some((pharmacy) => pharmacy.name === "New Care Pharmacy"));

  await request("PATCH", `/admin/stores/${storeProfile._id}/suspend`, undefined, admin);
  const afterSuspend = await request("GET", "/pharmacies?latitude=26.77&longitude=83.38");
  assert.ok(!afterSuspend.body.pharmacies.some((pharmacy) => pharmacy.name === "New Care Pharmacy"));

  const rider = await request("POST", "/auth/register", {
    fullName: "New Rider", email: "rider@example.com", mobile: "9876533333", password: "rider-password", role: "delivery_boy",
    profile: { address: "Rider Street", city: "Gorakhpur", state: "UP", pincode: "273001", drivingLicenseNumber: "DRV-1", vehicleType: "bike", vehicleNumber: "UP53XY0001" },
  });
  assert.equal((await request("PATCH", "/delivery/availability", { isOnline: true }, rider.body.token)).status, 403, "unapproved riders stay offline");
  const riders = await request("GET", "/admin/riders?status=pending", undefined, admin);
  const riderProfile = riders.body.riders.find((item) => item.user.email === "rider@example.com");
  await request("PATCH", `/admin/riders/${riderProfile._id}/approval`, { isApproved: true }, admin);
  assert.equal((await request("PATCH", "/delivery/availability", { isOnline: true }, rider.body.token)).status, 200);

  const area = await request("POST", "/admin/service-areas", { name: "New Delhi", latitude: 28.61, longitude: 77.2, radiusKm: 12 }, admin);
  assert.equal(area.status, 201);
  assert.equal(area.body.serviceArea.areaId, "new-delhi");
  const check = await request("GET", "/service-areas/check?latitude=28.62&longitude=77.21");
  assert.equal(check.body.available, true, "new area takes effect immediately");
  await request("PATCH", "/admin/service-areas/new-delhi", { isActive: false }, admin);
  assert.equal((await request("GET", "/service-areas/check?latitude=28.62&longitude=77.21")).body.available, false);
  await request("PATCH", "/admin/service-areas/new-delhi", { isActive: true }, admin);
  const blocked = await request("POST", "/admin/service-areas", { name: "Old Market", latitude: 28.62, longitude: 77.21, radiusKm: 1, isBlocked: true }, admin);
  assert.equal(blocked.status, 201);
  assert.equal((await request("GET", "/service-areas/check?latitude=28.62&longitude=77.21")).body.available, false);
  assert.equal((await request("GET", "/service-areas/check?latitude=28.66&longitude=77.2")).body.available, true);
  assert.equal((await request("DELETE", "/admin/service-areas/old-market", undefined, admin)).status, 200);
  assert.equal((await request("GET", "/service-areas/check?latitude=28.62&longitude=77.21")).body.available, true);
  await request("PATCH", "/admin/service-areas/new-delhi", { isActive: false }, admin);

  await request("PATCH", `/admin/users/${rider.body.user._id}/active`, { isActive: false }, admin);
  assert.equal((await request("GET", "/auth/me", undefined, rider.body.token)).status, 401, "blocked users are signed out");
  const adminUser = await User.findOne({ email: "admin@example.com" });
  assert.equal((await request("PATCH", `/admin/users/${adminUser._id}/active`, { isActive: false }, admin)).status, 400);
  assert.equal((await request("DELETE", `/admin/users/${adminUser._id}`, undefined, admin)).status, 400, "admins cannot delete themselves");
  const deleted = await request("DELETE", `/admin/users/${rider.body.user._id}`, undefined, admin);
  assert.equal(deleted.status, 200);
  const gone = await User.findById(rider.body.user._id);
  assert.equal(gone.fullName, "Deleted user");
  assert.ok(gone.deletedAt);
  assert.equal((await request("GET", "/admin/users?search=rider@example.com", undefined, admin)).body.count, 0, "deleted users leave the list");
  assert.equal((await request("DELETE", `/admin/users/${rider.body.user._id}`, undefined, admin)).status, 404);
});

test("doctors set hours and handle appointment requests", { skip }, async () => {
  const signup = await request("POST", "/auth/register", {
    fullName: "Dr. Dashboard", email: "drdash@example.com", mobile: "9876544444", password: "doctor-password", role: "doctor",
    profile: { registrationNumber: "REG-DASH", specialization: "General Physician", qualification: "MBBS", experience: 5, consultationFee: 300 },
  });
  const doctorToken = signup.body.token;
  const profile = await DoctorProfile.findOneAndUpdate({ registrationNumber: "REG-DASH" }, { $set: { isListed: true } }, { returnDocument: "after" });

  const closed = await request("GET", `/doctors/${profile._id}/slots?date=${tomorrowIst()}`);
  assert.equal(closed.body.hasSchedule, false);
  assert.equal((await request("PUT", "/doctor/availability", { slotMinutes: 7, weekly: [] }, doctorToken)).status, 400);
  const saved = await request("PUT", "/doctor/availability", everyDay, doctorToken);
  assert.equal(saved.status, 200);

  const patient = await request("POST", "/auth/register", {
    fullName: "Slot Patient", email: "slotpatient@example.com", mobile: "9876555555", password: "patient-password", role: "patient",
    profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
  });
  const slots = await request("GET", `/doctors/${profile._id}/slots?date=${tomorrowIst()}`);
  const slot = slots.body.slots.find((item) => item.isAvailable);
  const requested = await request("POST", "/appointments", { doctorId: profile._id, scheduledAt: slot.startsAt }, patient.body.token);
  assert.equal(requested.status, 201);
  const after = await request("GET", `/doctors/${profile._id}/slots?date=${tomorrowIst()}`);
  assert.equal(after.body.slots.find((item) => item.startsAt === slot.startsAt).isAvailable, false, "booked slot is no longer free");

  const inbox = await request("GET", "/doctor/appointments?status=requested", undefined, doctorToken);
  assert.equal(inbox.body.appointments[0].patient.fullName, "Slot Patient");
  const id = requested.body.appointment._id;
  assert.equal((await request("PATCH", `/doctor/appointments/${id}/complete`, { note: "x" }, doctorToken)).status, 409, "cannot complete before confirming");
  const confirmed = await request("PATCH", `/doctor/appointments/${id}/confirm`, undefined, doctorToken);
  assert.equal(confirmed.body.appointment.status, "confirmed");
  assert.equal((await request("PATCH", `/doctor/appointments/${id}/complete`, { note: "x" }, doctorToken)).status, 409, "cannot complete a future visit");
  assert.equal((await request("PATCH", `/doctor/appointments/${id}/cancel`, {}, doctorToken)).status, 400, "a reason is required");
  const cancelled = await request("PATCH", `/doctor/appointments/${id}/cancel`, { reason: "Emergency surgery" }, doctorToken);
  assert.equal(cancelled.body.appointment.statusReason, "Emergency surgery");
  const reopened = await request("GET", `/doctors/${profile._id}/slots?date=${tomorrowIst()}`);
  assert.equal(reopened.body.slots.find((item) => item.startsAt === slot.startsAt).isAvailable, true, "cancelled slot opens again");

  // A past confirmed visit can be completed with advice for the patient.
  const past = await Appointment.create({ patient: patient.body.user._id, doctor: profile._id, scheduledAt: new Date(Date.now() - 3_600_000), status: "confirmed" });
  const done = await request("PATCH", `/doctor/appointments/${past._id}/complete`, { note: "Drink plenty of water." }, doctorToken);
  assert.equal(done.body.appointment.status, "completed");
  const mine = await request("GET", "/appointments", undefined, patient.body.token);
  assert.equal(mine.body.appointments.find((item) => item._id === String(past._id)).doctorNote, "Drink plenty of water.");
  assert.equal((await request("GET", "/doctor/appointments", undefined, patient.body.token)).status, 403);
});

test("forgot password emails a one-time link that resets the password", { skip }, async () => {
  const sent = [];
  const realFetch = globalThis.fetch;
  process.env.RESEND_API_KEY = "re_test";
  process.env.RESEND_API_URL = "https://resend.test";
  // Capture outgoing emails; every other request goes through normally.
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith("https://resend.test")) {
      sent.push(JSON.parse(options.body));
      return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
    }
    return realFetch(url, options);
  };
  try {
    await request("POST", "/auth/register", {
      fullName: "Forgetful", email: "forgetful@example.com", mobile: "9876566666", password: "old-password", role: "patient",
      profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
    });
    const oldSession = (await request("POST", "/auth/login", { email: "forgetful@example.com", password: "old-password" })).body.token;
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(sent.length, 1, "a welcome email is sent after sign-up");
    assert.equal(sent[0].subject, "Welcome to Health Saathi");
    sent.length = 0;

    const unknown = await request("POST", "/auth/forgot-password", { email: "nobody@example.com" });
    const known = await request("POST", "/auth/forgot-password", { email: "Forgetful@Example.com" });
    assert.equal(unknown.status, 200);
    assert.equal(known.body.message, unknown.body.message, "responses do not reveal which emails exist");
    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].to, ["forgetful@example.com"]);
    const token = /token=([a-f0-9]{64})/.exec(sent[0].text)[1];

    assert.equal((await request("POST", "/auth/reset-password", { token: "a".repeat(64), password: "new-password" })).status, 400);
    assert.equal((await request("POST", "/auth/reset-password", { token, password: "short" })).status, 400);
    const reset = await request("POST", "/auth/reset-password", { token, password: "new-password" });
    assert.equal(reset.status, 200);
    assert.equal((await request("POST", "/auth/reset-password", { token, password: "another-password" })).status, 400, "links work once");
    assert.equal((await request("GET", "/auth/me", undefined, oldSession)).status, 401, "old sessions are signed out");
    assert.equal((await request("POST", "/auth/login", { email: "forgetful@example.com", password: "new-password" })).status, 200);
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_URL;
  }
});

test("prescription medicines need an uploaded prescription that only the right people can open", { skip }, async () => {
  const patientA = (await request("POST", "/auth/register", {
    fullName: "Rx Patient", email: "rx@example.com", mobile: "9876577777", password: "rx-password", role: "patient",
    profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
  })).body.token;
  const patientB = (await request("POST", "/auth/register", {
    fullName: "Other Patient", email: "other@example.com", mobile: "9876588888", password: "other-password", role: "patient",
    profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
  })).body.token;
  const rxMedicine = await Medicine.create({
    name: "Azithromycin", brand: "T", category: "Antibiotics", price: 85, originalPrice: 100,
    pharmacy: medicine.pharmacy, stockQuantity: 5, prescriptionRequired: true,
  });

  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("rest of image")]);
  assert.equal((await request("POST", "/prescriptions", { fileName: "virus.exe", data: Buffer.from("MZ fake program").toString("base64") }, patientA)).status, 415);
  const upload = await request("POST", "/prescriptions", { fileName: "my rx.png", data: `data:image/png;base64,${png.toString("base64")}` }, patientA);
  assert.equal(upload.status, 201);
  assert.equal(upload.body.prescription.mimeType, "image/png");
  const prescriptionId = upload.body.prescription._id;

  const order = (prescription) => request("POST", "/orders", {
    items: [{ medicineId: rxMedicine._id, quantity: 1 }],
    delivery: { mode: "address", address: "12 Test Street, Gorakhpur", latitude: 26.77, longitude: 83.38 },
    ...(prescription && { prescriptionId: prescription }),
  }, patientA);
  assert.equal((await order()).status, 422, "no prescription, no order");
  const otherUpload = await request("POST", "/prescriptions", { fileName: "b.png", data: png.toString("base64") }, patientB);
  assert.equal((await order(otherUpload.body.prescription._id)).status, 422, "cannot use someone else's prescription");
  const placed = await order(prescriptionId);
  assert.equal(placed.status, 201);
  assert.equal(placed.body.order.prescriptionReview.status, "pending");

  const download = async (token) => {
    const response = await fetch(`${baseUrl}/prescriptions/${prescriptionId}/file`, { headers: { Authorization: `Bearer ${token}` } });
    return { status: response.status, type: response.headers.get("content-type"), bytes: Buffer.from(await response.arrayBuffer()) };
  };
  const own = await download(patientA);
  assert.equal(own.status, 200);
  assert.equal(own.type, "image/png");
  assert.ok(own.bytes.equals(png), "file comes back byte for byte");
  assert.equal((await download(patientB)).status, 404, "other patients cannot open it");

  const storeToken = (await request("POST", "/auth/login", { email: "store@example.com", password: "store-password" })).body.token;
  assert.equal((await download(storeToken)).status, 200, "the receiving store can open it");
  const accepted = await request("PATCH", `/store/orders/${placed.body.order._id}/accept`, undefined, storeToken);
  assert.equal(accepted.body.order.prescriptionReview.status, "approved");
});

test("orders notify the pharmacy and the patient", { skip }, async () => {
  const patient = (await request("POST", "/auth/register", {
    fullName: "Notified Patient", email: "notified@example.com", mobile: "9876599999", password: "notify-password", role: "patient",
    profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
  })).body.token;
  const store = (await request("POST", "/auth/login", { email: "store@example.com", password: "store-password" })).body.token;
  // Notifications are written in the background, so poll briefly for them.
  const waitFor = async (token, type) => {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const { body } = await request("GET", "/notifications", undefined, token);
      const match = body.notifications.find((item) => item.type === type);
      if (match) return { match, body };
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`No ${type} notification arrived`);
  };

  const placed = await request("POST", "/orders", {
    items: [{ medicineId: medicine._id, quantity: 1 }],
    delivery: { mode: "address", address: "12 Test Street, Gorakhpur", latitude: 26.77, longitude: 83.38 },
  }, patient);
  assert.equal(placed.status, 201);

  const storeNew = await waitFor(store, "order.new");
  assert.match(storeNew.match.title, /New order/);
  assert.equal(storeNew.match.link, "/store/orders");
  assert.ok(storeNew.body.unreadCount >= 1);
  await waitFor(patient, "order.placed");

  await request("PATCH", `/store/orders/${placed.body.order._id}/accept`, undefined, store);
  const accepted = await waitFor(patient, "order.accepted");
  assert.equal(accepted.match.link, `/my-orders/${placed.body.order._id}/track`);

  assert.equal((await request("PATCH", `/notifications/${accepted.match._id}/read`, undefined, store)).status, 200);
  assert.equal((await request("GET", "/notifications", undefined, patient)).body.unreadCount, 2, "others cannot mark my notifications read");
  await request("PATCH", `/notifications/${accepted.match._id}/read`, undefined, patient);
  assert.equal((await request("GET", "/notifications", undefined, patient)).body.unreadCount, 1);
  await request("PATCH", "/notifications/read-all", undefined, patient);
  assert.equal((await request("GET", "/notifications", undefined, patient)).body.unreadCount, 0);
});

test("sign-up requires accepting the Terms and records the version", { skip }, async () => {
  const account = {
    fullName: "Terms Reader", email: "terms@example.com", mobile: "9876511112", password: "terms-password", role: "patient",
    profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
  };
  const refused = await request("POST", "/auth/register", { ...account, acceptedTerms: false });
  assert.equal(refused.status, 400);
  assert.match(refused.body.errors.join(" "), /Terms of Service/);
  assert.equal((await request("POST", "/auth/register", account)).status, 201);
  const saved = await User.findOne({ email: "terms@example.com" }).lean();
  assert.ok(saved.termsAcceptedAt instanceof Date);
  assert.match(saved.termsVersion, /^\d{4}-\d{2}-\d{2}$/);
});

test("sign-up needs the email verified with a one-time code", { skip }, async () => {
  const outbox = [];
  const realFetch = globalThis.fetch;
  Object.assign(process.env, { SIGNUP_VERIFICATION: "email", RESEND_API_KEY: "re_test", RESEND_API_URL: "https://resend.test" });
  // Capture the codes that would be emailed.
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith("https://resend.test")) {
      const email = JSON.parse(options.body);
      outbox.push({ to: email.to[0], code: /\b(\d{6})\b/.exec(email.subject)[1] });
      return new Response(JSON.stringify({ id: "email" }), { status: 200 });
    }
    return realFetch(url, options);
  };
  try {
    const account = {
      fullName: "Verified Person", email: "Verified@Example.com", mobile: "9876500077", password: "verify-password", role: "patient",
      profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
    };
    assert.equal((await request("GET", "/auth/otp/config")).body.emailRequired, true);
    const blocked = await request("POST", "/auth/register", account);
    assert.equal(blocked.status, 400);
    assert.match(blocked.body.errors.join(" "), /verify your email address/);

    assert.equal((await request("POST", "/auth/otp/send", { email: "store@example.com" })).status, 409, "registered emails are refused");
    assert.equal((await request("POST", "/auth/otp/send", { email: account.email })).status, 200);
    assert.equal(outbox.at(-1).to, "verified@example.com");
    assert.equal((await request("POST", "/auth/otp/send", { email: account.email })).status, 429, "one code per minute");
    const code = outbox.at(-1).code;

    const wrong = await request("POST", "/auth/otp/verify", { email: account.email, code: code === "000000" ? "111111" : "000000" });
    assert.equal(wrong.status, 400);
    assert.match(wrong.body.message, /4 attempts left/);
    const proof = (await request("POST", "/auth/otp/verify", { email: account.email, code })).body.verificationToken;
    assert.ok(proof);
    assert.equal((await request("POST", "/auth/otp/verify", { email: account.email, code })).status, 400, "codes work once");

    const swapped = await request("POST", "/auth/register", { ...account, email: "someone.else@example.com", verification: { email: proof } });
    assert.equal(swapped.status, 400, "a proof only works for the address it was issued for");

    const created = await request("POST", "/auth/register", { ...account, verification: { email: proof } });
    assert.equal(created.status, 201, "no mobile code is needed");
    assert.ok((await User.findOne({ email: "verified@example.com" }).lean()).emailVerifiedAt);
  } finally {
    globalThis.fetch = realFetch;
    process.env.SIGNUP_VERIFICATION = "off";
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_URL;
  }
});

test("every role verifies its email by code before sign-up and gets a welcome email", { skip }, async () => {
  const outbox = [];
  const realFetch = globalThis.fetch;
  Object.assign(process.env, { SIGNUP_VERIFICATION: "", RESEND_API_KEY: "re_test", RESEND_API_URL: "https://resend.test" });
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith("https://resend.test")) {
      const email = JSON.parse(options.body);
      outbox.push({ to: email.to[0], subject: email.subject, text: email.text });
      return new Response(JSON.stringify({ id: "email" }), { status: 200 });
    }
    return realFetch(url, options);
  };
  const place = { city: "Gorakhpur", state: "UP", pincode: "273001" };
  const profiles = {
    patient: { address: "1 Road", ...place },
    doctor: { registrationNumber: "REG-ROLE-1", specialization: "General", qualification: "MBBS", experience: 3, consultationFee: 300 },
    medical_store: { storeName: "Role Store", drugLicenseNumber: "DL-ROLE-1", storeAddress: "2 Road", ...place },
    delivery_boy: { address: "3 Road", drivingLicenseNumber: "DRV-ROLE-1", vehicleType: "bike", vehicleNumber: "UP53AB1234", ...place },
    lab_partner: { labName: "Role Lab", labLicenseNumber: "LAB-ROLE-1", pathologistName: "Dr Path", labAddress: "4 Road", ...place },
    ambulance_provider: { providerName: "Role Ambulance", providerType: "individual", registrationNumber: "AMB-ROLE-1", address: "5 Road", ...place },
  };
  try {
    assert.equal((await request("GET", "/auth/otp/config")).body.emailRequired, true, "an empty setting keeps verification on");
    let mobile = 9876511100;
    for (const [role, profile] of Object.entries(profiles)) {
      const account = {
        fullName: `Role ${role}`, email: `role-${role}@example.com`, mobile: String(mobile++), password: "role-password",
        role, acceptedTerms: true, profile,
      };
      const blocked = await request("POST", "/auth/register", account);
      assert.equal(blocked.status, 400, `${role} cannot sign up without the email code`);

      assert.equal((await request("POST", "/auth/otp/send", { email: account.email })).status, 200);
      const code = /\b(\d{6})\b/.exec(outbox.at(-1).subject)[1];
      const proof = (await request("POST", "/auth/otp/verify", { email: account.email, code })).body.verificationToken;
      const created = await request("POST", "/auth/register", { ...account, verification: { email: proof } });
      assert.equal(created.status, 201, `${role}: ${JSON.stringify(created.body)}`);

      await new Promise((resolve) => setTimeout(resolve, 50));
      const welcome = outbox.find((email) => email.to === account.email && email.subject === "Welcome to Health Saathi");
      assert.ok(welcome, `${role} gets a welcome email`);
      if (role !== "patient") assert.match(welcome.text, /approve/);
    }
  } finally {
    globalThis.fetch = realFetch;
    process.env.SIGNUP_VERIFICATION = "off";
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_URL;
  }
});

test("only the owner, approving with their code, can create and manage admins", { skip }, async () => {
  const ownerCode = "HSA-OWNR-CODE-7777";
  await User.create({
    fullName: "Owner", email: "owner-admin@example.com", mobile: "9000007777", password: "owner-password",
    role: "admin", isOwner: true, adminCodeHash: await hashAdminCode(ownerCode),
  });
  const wrongCode = await request("POST", "/auth/admin/login", { email: "owner-admin@example.com", password: "owner-password", accessCode: "HSA-AAAA-BBBB-CCCC" });
  assert.equal(wrongCode.status, 401, "the right password alone is not enough");
  const owner = (await request("POST", "/auth/admin/login", { email: "owner-admin@example.com", password: "owner-password", accessCode: ownerCode.toLowerCase() })).body.token;
  assert.ok(owner, "codes are accepted in any case");

  const details = { fullName: "Second Admin", email: "second-admin@example.com", mobile: "9000006666", password: "second-password" };
  const unapproved = await request("POST", "/admin/admins", { ...details, ownerCode: "HSA-AAAA-BBBB-CCCC" }, owner);
  assert.equal(unapproved.status, 403, "creating an admin needs the owner code");

  const created = await request("POST", "/admin/admins", { ...details, ownerCode }, owner);
  assert.equal(created.status, 201);
  assert.match(created.body.accessCode, /^HSA-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(created.body.admin.adminCodeHash, undefined, "the hash never leaves the server");

  const second = (await request("POST", "/auth/admin/login", { ...details, accessCode: created.body.accessCode })).body.token;
  assert.ok(second);
  assert.equal((await request("GET", "/admin/overview", undefined, second)).status, 200, "new admins can use the panel");
  assert.equal((await request("GET", "/admin/admins", undefined, second)).status, 403, "only the owner sees admins");
  assert.equal((await request("POST", "/admin/admins", { ...details, email: "third@example.com", mobile: "9000005555", ownerCode: created.body.accessCode }, second)).status, 403, "other admins cannot create admins");

  const listed = await request("GET", "/admin/admins", undefined, owner);
  assert.equal(listed.body.admins.filter((a) => a.email.endsWith("-admin@example.com")).length, 2);

  const reset = await request("POST", `/admin/admins/${created.body.admin._id}/reset-code`, { ownerCode }, owner);
  assert.equal(reset.status, 200);
  assert.equal((await request("GET", "/admin/overview", undefined, second)).status, 401, "a new code signs the admin out");
  assert.equal((await request("POST", "/auth/admin/login", { ...details, accessCode: created.body.accessCode })).status, 401, "the old code stops working");

  const blocked = await request("PATCH", `/admin/admins/${created.body.admin._id}/active`, { isActive: false, ownerCode }, owner);
  assert.equal(blocked.status, 200);
  assert.equal((await request("POST", "/auth/admin/login", { ...details, accessCode: reset.body.accessCode })).status, 401, "blocked admins cannot sign in");
  const ownerId = (await User.findOne({ email: "owner-admin@example.com" }))._id;
  assert.equal((await request("PATCH", `/admin/admins/${ownerId}/active`, { isActive: false, ownerCode }, owner)).status, 400, "the owner cannot block themselves");
});

test("accepted orders are assigned to the nearest free rider automatically", { skip }, async () => {
  // Earlier tests leave accepted orders waiting; riders going online would rightly take them.
  await Order.updateMany({ status: "accepted", deliveryPartner: null }, { $set: { status: "cancelled" } });
  const owner = await User.create({ fullName: "Auto Store", email: "auto-store@example.com", mobile: "9876577002", password: "store-password", role: "medical_store" });
  const shop = await Pharmacy.create({ name: "Auto Pharmacy", address: "Golghar", stationId: "gorakhpur", latitude: 26.76, longitude: 83.37, owner: owner._id });
  const stocked = await Medicine.create({ name: "Cetirizine", brand: "Test", category: "Allergy", price: 20, originalPrice: 25, pharmacy: shop._id, stockQuantity: 20 });
  const store = (await request("POST", "/auth/login", { email: "auto-store@example.com", password: "store-password" })).body.token;
  await User.create({ fullName: "Auto Patient", email: "auto-patient@example.com", mobile: "9876577001", password: "auto-password", role: "patient" });
  const customer = (await request("POST", "/auth/login", { email: "auto-patient@example.com", password: "auto-password" })).body.token;

  const makeRider = async (name, mobile, latitude, longitude) => {
    const user = await User.create({ fullName: name, email: `${name.toLowerCase()}@example.com`, mobile, password: "rider-password", role: "delivery_boy" });
    await DeliveryBoyProfile.create({
      user: user._id, address: "Rider Lane", city: "Gorakhpur", state: "UP", pincode: "273001",
      drivingLicenseNumber: `DL-${mobile}`, vehicleType: "bike", vehicleNumber: `UP53${mobile.slice(-4)}`, isApproved: true,
    });
    const token = (await request("POST", "/auth/login", { email: user.email, password: "rider-password" })).body.token;
    assert.equal((await request("POST", "/delivery/location", { latitude, longitude }, token)).status, 200);
    assert.equal((await request("PATCH", "/delivery/availability", { isOnline: true }, token)).status, 200);
    return { id: String(user._id), token };
  };
  const near = await makeRider("NearRider", "9000001111", 26.761, 83.371);
  const far = await makeRider("FarRider", "9000002222", 26.79, 83.4);

  const placeAndAccept = async () => {
    const placed = await request("POST", "/orders", {
      items: [{ medicineId: stocked._id, quantity: 1 }],
      delivery: { mode: "address", address: "12 Test Street, Gorakhpur", latitude: 26.77, longitude: 83.38 },
    }, customer);
    assert.equal(placed.status, 201, JSON.stringify(placed.body));
    return request("PATCH", `/store/orders/${placed.body.order._id}/accept`, undefined, store);
  };
  const partnerOf = async (orderId, expected) => {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const order = await Order.findById(orderId).lean();
      if (String(order.deliveryPartner ?? "") === String(expected ?? "")) return order;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`Order ${orderId} was not assigned to ${expected}`);
  };

  const first = await placeAndAccept();
  assert.equal(first.body.order.status, "assigned", "assigned the moment the store accepts");
  assert.equal(String(first.body.order.deliveryPartner), near.id, "the nearest rider gets it");
  const firstId = first.body.order._id;

  assert.equal((await request("PATCH", `/delivery/orders/${firstId}/decline`, undefined, near.token)).status, 200);
  await partnerOf(firstId, far.id); // declined orders move on to the next rider
  assert.equal((await request("PATCH", `/delivery/orders/${firstId}/decline`, undefined, near.token)).status, 409, "only the assigned rider can decline");

  const second = await placeAndAccept();
  assert.equal(String(second.body.order.deliveryPartner), near.id, "the rider who declined is free for other orders");

  const third = await placeAndAccept();
  assert.equal(third.body.order.status, "accepted", "waits when every rider is busy");
  assert.match(third.body.message, /next free one will be assigned/);

  assert.equal((await request("PATCH", `/delivery/orders/${firstId}/pickup`, undefined, far.token)).status, 200);
  const { deliveryCode } = await Order.findById(firstId).select("+deliveryCode").lean();
  const delivered = await request("PATCH", `/delivery/orders/${firstId}/deliver`, { code: deliveryCode, cashCollected: true }, far.token);
  assert.equal(delivered.status, 200);
  const waiting = await partnerOf(third.body.order._id, far.id);
  assert.equal(waiting.status, "assigned", "a rider who finishes picks up the waiting order");

  // Leave no rider online for any later test.
  await DeliveryBoyProfile.updateMany({}, { $set: { isOnline: false } });
});

test("patient and doctor chat, share files and call inside a consultation", { skip }, async () => {
  const login = async (email) => (await request("POST", "/auth/login", { email, password: "room-password" })).body.token;
  const patientUser = await User.create({ fullName: "Room Patient", email: "room-patient@example.com", mobile: "9876588001", password: "room-password", role: "patient" });
  const doctorUser = await User.create({ fullName: "Dr. Room", email: "room-doctor@example.com", mobile: "9876588002", password: "room-password", role: "doctor" });
  await User.create({ fullName: "Stranger", email: "room-stranger@example.com", mobile: "9876588003", password: "room-password", role: "patient" });
  const profile = await DoctorProfile.create({ user: doctorUser._id, name: "Dr. Room", registrationNumber: "ROOM-1", specialization: "General", qualification: "MBBS", experience: 5, consultationFee: 300, isListed: true });
  const appointment = await Appointment.create({
    patient: patientUser._id, doctor: profile._id, scheduledAt: new Date(Date.now() + 3 * 86_400_000), consultationMode: "online", status: "confirmed",
  });
  const [patientToken, doctorToken, strangerToken] = await Promise.all(["room-patient@example.com", "room-doctor@example.com", "room-stranger@example.com"].map(login));
  const room = `/consultations/${appointment._id}`;

  assert.equal((await request("GET", room, undefined, strangerToken)).status, 404, "outsiders cannot open the room");
  const opened = await request("GET", room, undefined, patientToken);
  assert.equal(opened.status, 200);
  assert.equal(opened.body.consultation.other.name, "Dr. Room");
  assert.equal(opened.body.consultation.canCall, true, "joinable right away, before the slot time");
  assert.ok(opened.body.iceServers.length >= 1);

  const sent = await request("POST", `${room}/messages`, { text: "Namaste doctor, mujhe bukhar hai." }, patientToken);
  assert.equal(sent.status, 201);
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4d40000000049454e44ae426082", "hex");
  const photo = await request("POST", `${room}/messages`, { fileName: "report.png", data: png.toString("base64") }, patientToken);
  assert.equal(photo.status, 201);
  assert.equal(photo.body.message.file.fileId, undefined, "storage ids stay private");
  assert.equal((await request("POST", `${room}/messages`, { fileName: "x.exe", data: Buffer.from("MZ-not-allowed").toString("base64") }, patientToken)).status, 415);

  const seen = await request("GET", `${room}/messages`, undefined, doctorToken);
  assert.deepEqual(seen.body.messages.map((m) => m.kind), ["text", "file"]);
  const file = await fetch(`${baseUrl}${room}/files/${photo.body.message._id}`, { headers: { Authorization: `Bearer ${doctorToken}` } });
  assert.equal(file.headers.get("content-type"), "image/png");
  assert.ok(Buffer.from(await file.arrayBuffer()).equals(png));
  const afterRead = await request("GET", `${room}/messages?after=${sent.body.message._id}`, undefined, patientToken);
  assert.equal(afterRead.body.messages.length, 1, "only newer messages come back");
  assert.equal(String(afterRead.body.lastReadByOther), String(photo.body.message._id), "the doctor read both");

  const call = await request("POST", `${room}/call`, { kind: "video" }, doctorToken);
  assert.equal(call.status, 201);
  const { callId } = call.body.call;
  assert.equal((await request("POST", `${room}/call`, { kind: "audio" }, patientToken)).status, 409, "one call at a time");
  assert.equal((await request("GET", `${room}/messages`, undefined, patientToken)).body.call.status, "ringing");
  await request("POST", `${room}/call/signals`, { callId, type: "offer", payload: { type: "offer", sdp: "v=0" } }, doctorToken);
  const signals = await request("GET", `${room}/call/signals?callId=${callId}`, undefined, patientToken);
  assert.equal(signals.body.signals[0].type, "offer");
  assert.equal((await request("GET", `${room}/call/signals?callId=${callId}`, undefined, doctorToken)).body.signals.length, 0, "you never get your own signals");
  assert.equal((await request("POST", `${room}/call/answer`, { callId }, doctorToken)).status, 409, "the caller cannot answer");
  assert.equal((await request("POST", `${room}/call/answer`, { callId }, patientToken)).body.call.status, "active");
  assert.equal((await request("POST", `${room}/call/end`, { callId }, patientToken)).body.call.status, "ended");
  const log = (await request("GET", `${room}/messages?after=${photo.body.message._id}`, undefined, doctorToken)).body.messages;
  assert.match(log.at(-1).text, /^Video call · \d+ min$/);

  const done = await request("PATCH", `/doctor/appointments/${appointment._id}/complete`, { note: "Paracetamol 3 din" }, doctorToken);
  assert.equal(done.status, 200, "a started consultation can be completed before the slot time");
  assert.equal((await request("POST", `${room}/messages`, { text: "Report attach kar raha hoon" }, patientToken)).status, 201, "follow-up chat stays open");
  assert.equal((await request("POST", `${room}/call`, { kind: "audio" }, patientToken)).status, 409, "no calls after completion");
});

test("patients can consult an online doctor instantly", { skip }, async () => {
  const login = async (email) => (await request("POST", "/auth/login", { email, password: "instant-password" })).body.token;
  await User.create({ fullName: "Instant Patient", email: "instant-patient@example.com", mobile: "9876599101", password: "instant-password", role: "patient" });
  const doctorUser = await User.create({ fullName: "Dr. Now", email: "instant-doctor@example.com", mobile: "9876599102", password: "instant-password", role: "doctor" });
  const profile = await DoctorProfile.create({ user: doctorUser._id, name: "Dr. Now", registrationNumber: "NOW-1", specialization: "General", qualification: "MBBS", experience: 3, consultationFee: 200, isListed: true });
  const [patientToken, doctorToken] = await Promise.all([login("instant-patient@example.com"), login("instant-doctor@example.com")]);

  assert.equal((await request("POST", "/appointments/instant", { doctorId: profile._id }, patientToken)).status, 409, "offline doctors cannot be consulted now");
  assert.equal((await request("PATCH", "/doctor/instant", { isAvailable: true }, doctorToken)).status, 200);
  const listed = await request("GET", "/doctors?search=Dr.%20Now");
  assert.equal(listed.body.doctors[0].isAvailableNow, true);
  assert.equal(listed.body.doctors[0].instantSeenAt, undefined, "raw presence data stays private");

  const asked = await request("POST", "/appointments/instant", { doctorId: profile._id, patientNote: "Pet dard" }, patientToken);
  assert.equal(asked.status, 201);
  assert.equal(asked.body.appointment.consultationMode, "online");
  assert.equal((await request("POST", "/appointments/instant", { doctorId: profile._id }, patientToken)).status, 409, "one waiting request at a time");

  const waitingRoom = await request("GET", `/consultations/${asked.body.appointment._id}`, undefined, patientToken);
  assert.equal(waitingRoom.body.consultation.isInstant, true);
  assert.equal(waitingRoom.body.consultation.canChat, false, "the room opens once the doctor accepts");

  const accepted = await request("PATCH", `/doctor/appointments/${asked.body.appointment._id}/confirm`, undefined, doctorToken);
  assert.equal(accepted.status, 200, "instant requests can be accepted although their time has passed");
  const room = await request("GET", `/consultations/${asked.body.appointment._id}`, undefined, patientToken);
  assert.equal(room.body.consultation.canCall, true);

  // A request the doctor never answers expires and is cancelled.
  const second = await request("POST", "/appointments/instant", { doctorId: profile._id }, patientToken);
  await Appointment.updateOne({ _id: second.body.appointment._id }, { $set: { requestExpiresAt: new Date(Date.now() - 1000) } });
  const mine = await request("GET", "/appointments", undefined, patientToken);
  const expired = mine.body.appointments.find((item) => item._id === second.body.appointment._id);
  assert.equal(expired.status, "cancelled");
  assert.match(expired.statusReason, /did not respond/);
  assert.equal((await request("PATCH", `/doctor/appointments/${second.body.appointment._id}/confirm`, undefined, doctorToken)).status, 409);

  await request("PATCH", "/doctor/instant", { isAvailable: false }, doctorToken);
  assert.equal((await request("GET", "/doctors?search=Dr.%20Now")).body.doctors[0].isAvailableNow, false);
});

test("doctors issue an e-prescription the patient can download and order from", { skip }, async () => {
  const login = async (email) => (await request("POST", "/auth/login", { email, password: "rx-password" })).body.token;
  const patientUser = await User.create({ fullName: "Rx Patient", email: "rx-patient@example.com", mobile: "9876566101", password: "rx-password", role: "patient" });
  const doctorUser = await User.create({ fullName: "Dr. Rx", email: "rx-doctor@example.com", mobile: "9876566102", password: "rx-password", role: "doctor" });
  await User.create({ fullName: "Other Doctor", email: "rx-other@example.com", mobile: "9876566103", password: "rx-password", role: "doctor" });
  const profile = await DoctorProfile.create({ user: doctorUser._id, name: "Dr. Rx", registrationNumber: "RX-1", specialization: "General", qualification: "MBBS, MD", experience: 9, consultationFee: 300, isListed: true });
  const pharmacy = await Pharmacy.create({ name: "Rx Pharmacy", address: "Golghar", latitude: 26.765, longitude: 83.372 });
  const [paracetamol, azithro] = await Medicine.create([
    { name: "Paracetamol 650", brand: "Dolo", category: "Pain Relief", price: 30, originalPrice: 32, pharmacy: pharmacy._id, stockQuantity: 10 },
    { name: "Azithromycin 500", brand: "Azee", category: "Antibiotics", price: 120, originalPrice: 130, pharmacy: pharmacy._id, stockQuantity: 10, prescriptionRequired: true },
  ]);
  const appointment = await Appointment.create({
    patient: patientUser._id, doctor: profile._id, scheduledAt: new Date(Date.now() - 600_000), consultationMode: "online", status: "confirmed",
    patientNote: "Fever and sore throat",
  });
  const [patientToken, doctorToken, otherDoctorToken] = await Promise.all(["rx-patient@example.com", "rx-doctor@example.com", "rx-other@example.com"].map(login));
  const complete = (body) => request("PATCH", `/doctor/appointments/${appointment._id}/complete`, body, doctorToken);

  assert.equal((await complete({ prescription: { items: [{ dosage: "1 tablet" }] } })).status, 400, "every medicine needs a name");
  assert.equal((await complete({ prescription: { items: [{ name: "X", durationDays: 0 }] } })).status, 400);
  const done = await complete({
    note: "Drink warm water. Rest for 3 days.",
    prescription: {
      diagnosis: "Acute pharyngitis",
      items: [
        { name: "Paracetamol 650 mg", dosage: "1 tablet", frequency: "1-0-1", durationDays: 3, instructions: "After food" },
        { name: "Azithromycin 500", dosage: "1 tablet", frequency: "Once a day", durationDays: "3" },
        { name: "", dosage: "", frequency: "" },
      ],
      followUpOn: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
    },
  });
  assert.equal(done.status, 200);
  assert.equal(done.body.appointment.ePrescription.items.length, 2, "blank rows are dropped");
  const fileId = done.body.appointment.ePrescription.file;
  assert.ok(fileId, "a PDF copy is stored");

  const download = async (token) => fetch(`${baseUrl}/prescriptions/${fileId}/file`, { headers: { Authorization: `Bearer ${token}` } });
  const pdf = await download(patientToken);
  assert.equal(pdf.headers.get("content-type"), "application/pdf");
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), "%PDF-");
  assert.equal((await download(doctorToken)).status, 200, "the issuing doctor can open it");
  assert.equal((await download(otherDoctorToken)).status, 404, "other doctors cannot");

  const mine = await request("GET", "/appointments", undefined, patientToken);
  assert.equal(mine.body.appointments.find((item) => item._id === String(appointment._id)).ePrescription.diagnosis, "Acute pharyngitis");

  const near = await request("GET", `/appointments/${appointment._id}/prescription/pharmacies?latitude=26.77&longitude=83.38`, undefined, patientToken);
  assert.equal(near.status, 200);
  const best = near.body.pharmacies[0];
  assert.equal(best.pharmacy.name, "Rx Pharmacy");
  assert.deepEqual(best.matches.map((match) => String(match.medicine._id)), [String(paracetamol._id), String(azithro._id)]);
  assert.equal(best.missing.length, 0);
  assert.equal((await request("GET", `/appointments/${appointment._id}/prescription/pharmacies`, undefined, doctorToken)).status, 403, "patients only");

  const order = await request("POST", "/orders", {
    items: best.matches.map((match) => ({ medicineId: match.medicine._id, quantity: 1 })),
    delivery: { mode: "address", address: "12 Test Street, Gorakhpur", latitude: 26.77, longitude: 83.38 },
    prescriptionId: fileId,
  }, patientToken);
  assert.equal(order.status, 201, "the doctor's prescription covers the Rx medicine");
  assert.equal(order.body.order.subtotal, 150);
});
