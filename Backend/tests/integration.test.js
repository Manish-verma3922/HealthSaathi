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
  // Most tests sign people up directly; the OTP flow has its own test below.
  process.env.SIGNUP_VERIFICATION = "";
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
  await User.create({ fullName: "Admin", email: "admin@example.com", mobile: "9000009999", password: "admin-password", role: "admin" });
  const admin = (await request("POST", "/auth/login", { email: "admin@example.com", password: "admin-password" })).body.token;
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

  await request("PATCH", `/admin/users/${rider.body.user._id}/active`, { isActive: false }, admin);
  assert.equal((await request("GET", "/auth/me", undefined, rider.body.token)).status, 401, "blocked users are signed out");
  const adminUser = await User.findOne({ email: "admin@example.com" });
  assert.equal((await request("PATCH", `/admin/users/${adminUser._id}/active`, { isActive: false }, admin)).status, 400);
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

test("sign-up needs email and mobile verified with one-time codes", { skip }, async () => {
  const outbox = [];
  const realFetch = globalThis.fetch;
  Object.assign(process.env, {
    SIGNUP_VERIFICATION: "email,mobile",
    RESEND_API_KEY: "re_test",
    RESEND_API_URL: "https://resend.test",
    MSG91_AUTH_KEY: "msg91_test",
    MSG91_OTP_TEMPLATE_ID: "template_1",
    MSG91_API_URL: "https://msg91.test/api/v5",
  });
  // Capture the codes that would be emailed and texted.
  globalThis.fetch = async (url, options) => {
    const text = String(url);
    if (text.startsWith("https://resend.test")) {
      outbox.push({ channel: "email", code: /\b(\d{6})\b/.exec(JSON.parse(options.body).subject)[1] });
      return new Response(JSON.stringify({ id: "email" }), { status: 200 });
    }
    if (text.startsWith("https://msg91.test")) {
      const params = new URL(text).searchParams;
      outbox.push({ channel: "mobile", code: params.get("otp"), mobile: params.get("mobile") });
      return new Response(JSON.stringify({ type: "success" }), { status: 200 });
    }
    return realFetch(url, options);
  };
  const lastCode = (channel) => outbox.filter((item) => item.channel === channel).at(-1);
  try {
    const account = {
      fullName: "Verified Person", email: "Verified@Example.com", mobile: "9876500077", password: "verify-password", role: "patient",
      profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
    };
    assert.deepEqual((await request("GET", "/auth/otp/config")).body.required, ["email", "mobile"]);
    const blocked = await request("POST", "/auth/register", account);
    assert.equal(blocked.status, 400);
    assert.match(blocked.body.errors.join(" "), /verify your email address/);

    assert.equal((await request("POST", "/auth/otp/send", { channel: "email", target: "taken@example.com".replace("taken", "store") })).status, 409, "registered emails are refused");
    assert.equal((await request("POST", "/auth/otp/send", { channel: "email", target: account.email })).status, 200);
    assert.equal((await request("POST", "/auth/otp/send", { channel: "email", target: account.email })).status, 429, "one code per minute");
    const emailCode = lastCode("email").code;

    const wrongCode = emailCode === "000000" ? "111111" : "000000";
    const wrong = await request("POST", "/auth/otp/verify", { channel: "email", target: account.email, code: wrongCode });
    assert.equal(wrong.status, 400);
    assert.match(wrong.body.message, /4 attempts left/);
    const emailProof = (await request("POST", "/auth/otp/verify", { channel: "email", target: account.email, code: emailCode })).body.verificationToken;
    assert.ok(emailProof);
    assert.equal((await request("POST", "/auth/otp/verify", { channel: "email", target: account.email, code: emailCode })).status, 400, "codes work once");

    await request("POST", "/auth/otp/send", { channel: "mobile", target: account.mobile });
    assert.equal(lastCode("mobile").mobile, "919876500077", "Indian numbers get the 91 prefix");
    const mobileProof = (await request("POST", "/auth/otp/verify", { channel: "mobile", target: account.mobile, code: lastCode("mobile").code })).body.verificationToken;

    const swapped = await request("POST", "/auth/register", { ...account, email: "someone.else@example.com", verification: { email: emailProof, mobile: mobileProof } });
    assert.equal(swapped.status, 400, "a proof only works for the address it was issued for");

    const created = await request("POST", "/auth/register", { ...account, verification: { email: emailProof, mobile: mobileProof } });
    assert.equal(created.status, 201);
    const saved = await User.findOne({ email: "verified@example.com" }).lean();
    assert.ok(saved.emailVerifiedAt && saved.mobileVerifiedAt);
  } finally {
    globalThis.fetch = realFetch;
    process.env.SIGNUP_VERIFICATION = "";
    for (const key of ["RESEND_API_KEY", "RESEND_API_URL", "MSG91_AUTH_KEY", "MSG91_OTP_TEMPLATE_ID", "MSG91_API_URL"]) delete process.env[key];
  }
});

test("Firebase phone verification is accepted only for our project and the same number", { skip }, async () => {
  const { generateKeyPairSync } = await import("node:crypto");
  const { default: jwt } = await import("jsonwebtoken");
  const { clearFirebaseCertCache } = await import("../utils/firebaseAuth.js");
  const google = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const stranger = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = (keys) => keys.publicKey.export({ type: "spki", format: "pem" });
  const realFetch = globalThis.fetch;
  Object.assign(process.env, {
    SIGNUP_VERIFICATION: "mobile",
    SMS_PROVIDER: "firebase",
    FIREBASE_PROJECT_ID: "health-saathi-test",
    FIREBASE_CERTS_URL: "https://google-certs.test/",
  });
  clearFirebaseCertCache();
  // Stand-in for Google's public certificate endpoint.
  globalThis.fetch = async (url, options) => (String(url).startsWith("https://google-certs.test")
    ? new Response(JSON.stringify({ key1: pem(google) }), { status: 200, headers: { "Cache-Control": "public, max-age=600" } })
    : realFetch(url, options));
  const idToken = (phone, { keys = google, audience = "health-saathi-test" } = {}) => jwt.sign(
    { phone_number: phone, auth_time: Math.floor(Date.now() / 1000) },
    keys.privateKey.export({ type: "pkcs8", format: "pem" }),
    { algorithm: "RS256", keyid: "key1", audience, issuer: `https://securetoken.google.com/${audience}`, subject: "firebase-uid-1", expiresIn: "1h" },
  );
  try {
    assert.equal((await request("GET", "/auth/otp/config")).body.mobileProvider, "firebase");
    assert.equal((await request("POST", "/auth/otp/send", { channel: "mobile", target: "9876512345" })).status, 400, "the browser sends SMS through Firebase");

    const verifyWith = (token, target = "9876512345") => request("POST", "/auth/otp/firebase", { target, idToken: token });
    assert.equal((await verifyWith(idToken("+919876500000"))).status, 400, "a different verified number is refused");
    assert.equal((await verifyWith(idToken("+919876512345", { keys: stranger }))).status, 400, "tokens not signed by Google are refused");
    assert.equal((await verifyWith(idToken("+919876512345", { audience: "someone-elses-project" }))).status, 400, "tokens for other projects are refused");

    const proof = (await verifyWith(idToken("+919876512345"))).body.verificationToken;
    assert.ok(proof);
    const created = await request("POST", "/auth/register", {
      fullName: "Firebase Person", email: "firebase@example.com", mobile: "9876512345", password: "firebase-password", role: "patient",
      profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
      verification: { mobile: proof },
    });
    assert.equal(created.status, 201);
    assert.ok((await User.findOne({ mobile: "9876512345" }).lean()).mobileVerifiedAt);
  } finally {
    globalThis.fetch = realFetch;
    process.env.SIGNUP_VERIFICATION = "";
    for (const key of ["SMS_PROVIDER", "FIREBASE_PROJECT_ID", "FIREBASE_CERTS_URL"]) delete process.env[key];
    clearFirebaseCertCache();
  }
});
