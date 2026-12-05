// Ambulance booking: provider and vehicle verification, nearest-first dispatch with
// hand-over on decline/timeout, live tracking, the family link and safety checks.
// Runs only when TEST_MONGODB_URI is set (see integration.test.js).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import AmbulanceBooking from "../models/AmbulanceBooking.js";
import AmbulanceProviderProfile from "../models/AmbulanceProviderProfile.js";
import AmbulanceVehicle from "../models/AmbulanceVehicle.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";
const PASSWORD = "ambulance-password";
const PNG = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]).toString("base64")}`;
const DOCS = ["rc", "insurance", "fitness", "driver_license", "police_verification", "driver_photo"];
const PICKUP = { latitude: 26.76, longitude: 83.37, address: "12 Test Street, Gorakhpur" };
const HOSPITAL = { latitude: 26.8, longitude: 83.4, name: "District Hospital", address: "Hospital Road" };

let server;
let baseUrl;
let sweepAmbulanceRequests;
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
const eventually = async (find, timeoutMs = 3000) => {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const found = await find();
    if (found || Date.now() > end) return found;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};

const registerPatient = async (email, mobile, fullName) => (await request("POST", "/auth/register", {
  fullName, email, mobile, password: PASSWORD, role: "patient", acceptedTerms: true,
  profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001", dateOfBirth: "1990-01-01", gender: "male" },
})).body.token;

before(async () => {
  if (skip) return;
  Object.assign(process.env, {
    JWT_SECRET: process.env.JWT_SECRET || "integration-test-secret-with-at-least-32-chars",
    NODE_ENV: "test",
    AUTH_RATE_LIMIT: "1000",
    API_RATE_LIMIT: "100000",
    SIGNUP_VERIFICATION: "off",
    // No network in tests: routing falls back to straight lines at once.
    OSRM_URL: "http://127.0.0.1:9",
    OVERPASS_URL: "http://overpass.test/api",
  });
  await mongoose.connect(baseUri, { dbName: `healthsathi_ambulance_${Date.now()}` });
  await Promise.all([User.init(), AmbulanceVehicle.init(), AmbulanceBooking.init()]);
  const { default: app } = await import("../app.js");
  ({ sweepAmbulanceRequests } = await import("../utils/ambulance.js"));
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  tokens.patient = await registerPatient("amb-patient@example.com", "9333300001", "Ravi Kumar");
  tokens.patient2 = await registerPatient("amb-patient2@example.com", "9333300002", "Sita Devi");
  const admin = await User.create({ fullName: "Admin", email: "amb-admin@example.com", mobile: "9333300009", password: PASSWORD, role: "admin" });
  const jwt = (await import("jsonwebtoken")).default;
  tokens.admin = jwt.sign({ sub: String(admin._id), v: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" });
  ids.admin = admin._id;
});

after(async () => {
  if (skip) return;
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("private ambulances go online only after the provider and every paper are verified", { skip }, async () => {
  const registered = await request("POST", "/auth/register", {
    fullName: "Mohan Singh", email: "amb-provider@example.com", mobile: "9333300003", password: PASSWORD,
    role: "ambulance_provider", acceptedTerms: true,
    profile: { providerName: "Jeevan Rakshak Ambulance", providerType: "agency", registrationNumber: "AG-77", address: "Medical College Road", city: "Gorakhpur", state: "UP", pincode: "273013", isApproved: true },
  });
  assert.equal(registered.status, 201);
  tokens.providerA = registered.body.token;
  const me = await request("GET", "/auth/me", undefined, tokens.providerA);
  assert.equal(me.body.profile.isApproved, false, "providers cannot approve themselves");

  assert.equal((await request("POST", "/ambulance-partner/vehicles", { vehicleNumber: "12345", type: "bls", driver: { name: "Raju", mobile: "9876500001", licenseNumber: "UP5320190012345" } }, tokens.providerA)).status, 400);
  assert.equal((await request("POST", "/ambulance-partner/vehicles", { vehicleNumber: "UP53 AB 1234", type: "bls", driver: { name: "Raju", mobile: "123", licenseNumber: "UP5320190012345" } }, tokens.providerA)).status, 400);
  const added = await request("POST", "/ambulance-partner/vehicles", {
    vehicleNumber: "up53 ab 1234", type: "bls", equipment: ["oxygen", "stretcher"], attendantName: "Suresh",
    driver: { name: "Raju Yadav", mobile: "9876500001", licenseNumber: "UP53 20190012345" },
  }, tokens.providerA);
  assert.equal(added.status, 201);
  assert.equal(added.body.vehicle.vehicleNumber, "UP53AB1234");
  assert.equal(added.body.vehicle.status, "pending");
  ids.vehicleA = added.body.vehicle._id;
  assert.equal((await request("POST", "/ambulance-partner/vehicles", { vehicleNumber: "UP53AB1234", type: "als", driver: { name: "X Y", mobile: "9876500002", licenseNumber: "UP5320190099999" } }, tokens.providerA)).status, 409);

  const offline = await request("PATCH", `/ambulance-partner/vehicles/${ids.vehicleA}/online`, { isOnline: true }, tokens.providerA);
  assert.equal(offline.status, 403, "unverified provider cannot go online");

  const providerProfile = await AmbulanceProviderProfile.findOne({ providerName: "Jeevan Rakshak Ambulance" });
  assert.equal((await request("PATCH", `/admin/ambulance/vehicles/${ids.vehicleA}/review`, { status: "approved" }, tokens.admin)).status, 422, "papers missing");
  assert.equal((await request("PATCH", `/admin/ambulance/vehicles/${ids.vehicleA}/review`, { status: "rejected" }, tokens.admin)).status, 400, "a reason is required");

  const badFile = await request("POST", `/ambulance-partner/vehicles/${ids.vehicleA}/documents`, { kind: "rc", fileName: "rc.exe", data: Buffer.from("MZ not a pdf").toString("base64") }, tokens.providerA);
  assert.equal(badFile.status, 415);
  for (const kind of DOCS) {
    const uploaded = await request("POST", `/ambulance-partner/vehicles/${ids.vehicleA}/documents`, { kind, fileName: `${kind}.png`, data: PNG }, tokens.providerA);
    assert.equal(uploaded.status, 201);
  }
  assert.equal((await request("PATCH", `/admin/ambulance/vehicles/${ids.vehicleA}/review`, { status: "approved" }, tokens.admin)).status, 422, "provider must be approved first");

  const overview = await request("GET", "/admin/overview", undefined, tokens.admin);
  assert.equal(overview.body.pending.ambulanceProviders, 1);
  assert.equal(overview.body.pending.ambulances, 1);

  assert.equal((await request("PATCH", `/admin/ambulance/providers/${providerProfile._id}/approval`, { isApproved: true }, tokens.admin)).status, 200);
  const vehicles = await request("GET", "/admin/ambulance/vehicles?status=pending", undefined, tokens.admin);
  assert.equal(vehicles.body.vehicles[0].missingDocuments.length, 0);
  assert.equal(vehicles.body.vehicles[0].documents[0].fileId, undefined, "file ids are not exposed in lists");
  const docId = vehicles.body.vehicles[0].documents[0]._id;
  const file = await fetch(`${baseUrl}/admin/ambulance/vehicles/${ids.vehicleA}/documents/${docId}`, { headers: { Authorization: `Bearer ${tokens.admin}` } });
  assert.equal(file.status, 200);
  assert.equal(file.headers.get("content-type"), "image/png");
  assert.equal((await fetch(`${baseUrl}/admin/ambulance/vehicles/${ids.vehicleA}/documents/${docId}`, { headers: { Authorization: `Bearer ${tokens.providerA}` } })).status, 403);

  assert.equal((await request("PATCH", `/admin/ambulance/vehicles/${ids.vehicleA}/review`, { status: "approved" }, tokens.admin)).status, 200);
  const online = await request("PATCH", `/ambulance-partner/vehicles/${ids.vehicleA}/online`, { isOnline: true }, tokens.providerA);
  assert.equal(online.status, 200);
  assert.equal((await request("POST", `/ambulance-partner/vehicles/${ids.vehicleA}/location`, { latitude: 26.765, longitude: 83.372 }, tokens.providerA)).status, 200);

  // A second, farther ambulance from another provider (set up directly).
  const ownerB = await User.create({ fullName: "Kamal", email: "amb-provider-b@example.com", mobile: "9333300004", password: PASSWORD, role: "ambulance_provider" });
  await AmbulanceProviderProfile.create({ user: ownerB._id, providerName: "City Ambulance", providerType: "individual", address: "Civil Lines", city: "Gorakhpur", state: "UP", pincode: "273001", isApproved: true });
  const vehicleB = await AmbulanceVehicle.create({
    provider: ownerB._id, vehicleNumber: "UP53CD5678", type: "bls", status: "approved", isOnline: true,
    driver: { name: "Kamal Prasad", mobile: "9876500003", licenseNumber: "UP5320180054321" },
    documents: DOCS.map((kind) => ({ kind, fileId: new mongoose.Types.ObjectId() })),
    currentLocation: { latitude: 26.785, longitude: 83.39, updatedAt: new Date() },
  });
  ids.vehicleB = String(vehicleB._id);
  tokens.providerB = (await request("POST", "/auth/login", { email: "amb-provider-b@example.com", password: PASSWORD })).body.token;
});

test("a booking goes to the nearest ambulance, then the next one when declined", { skip }, async () => {
  assert.equal((await request("POST", "/ambulance/bookings", { ambulanceType: "bls", pickup: PICKUP }, tokens.patient)).status, 400, "a destination is needed unless it is an SOS");
  const estimate = await request("POST", "/ambulance/estimate", { ambulanceType: "bls", pickup: PICKUP, destination: HOSPITAL }, tokens.patient);
  assert.ok(estimate.body.fare.estimate > estimate.body.fare.baseFare);

  const booked = await request("POST", "/ambulance/bookings", {
    ambulanceType: "bls", pickup: PICKUP, destination: HOSPITAL, contactMobile: "9333300001", shareMedicalInfo: true, note: "Elderly, cannot walk",
  }, tokens.patient);
  assert.equal(booked.status, 201);
  const booking = booked.body.booking;
  ids.booking = booking._id;
  assert.equal(booking.status, "searching");
  assert.equal(booking.isOffered, true);
  assert.match(booking.pickupCode, /^\d{4}$/);
  assert.match(booking.sharePath, /^\/track\/ambulance\/[a-f0-9]{48}$/);
  assert.equal(booking.fare.estimate, estimate.body.fare.estimate, "the fare is fixed before booking");
  ids.pickupCode = booking.pickupCode;
  ids.sharePath = booking.sharePath;

  const twice = await request("POST", "/ambulance/bookings", { ambulanceType: "bls", pickup: PICKUP, destination: HOSPITAL }, tokens.patient);
  assert.equal(twice.status, 409, "one live request at a time");

  // The nearest ambulance (A) gets the offer first.
  let statusA = await request("GET", "/ambulance-partner/status", undefined, tokens.providerA);
  assert.equal(statusA.body.offers.length, 1);
  assert.equal(statusA.body.offers[0].contactMobile, undefined, "phone is hidden until accepted");
  assert.equal(statusA.body.offers[0].medicalInfo, undefined, "medical info is hidden until accepted");
  assert.equal((await request("GET", "/ambulance-partner/status", undefined, tokens.providerB)).body.offers.length, 0);

  // B cannot grab an offer that is not theirs.
  assert.equal((await request("POST", `/ambulance-partner/offers/${ids.booking}/accept`, { vehicleId: ids.vehicleB }, tokens.providerB)).status, 409);

  assert.equal((await request("POST", `/ambulance-partner/offers/${ids.booking}/decline`, { vehicleId: ids.vehicleA }, tokens.providerA)).status, 200);
  statusA = await request("GET", "/ambulance-partner/status", undefined, tokens.providerA);
  assert.equal(statusA.body.offers.length, 0);
  const statusB = await request("GET", "/ambulance-partner/status", undefined, tokens.providerB);
  assert.equal(statusB.body.offers.length, 1, "passed on to the next nearest");

  const accepted = await request("POST", `/ambulance-partner/offers/${ids.booking}/accept`, { vehicleId: ids.vehicleB }, tokens.providerB);
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.trip.contactMobile, "9333300001");
  assert.equal(accepted.body.trip.medicalInfo.consent, true);
  assert.equal((await request("POST", `/ambulance-partner/offers/${ids.booking}/accept`, { vehicleId: ids.vehicleA }, tokens.providerA)).status, 409);

  const patientNote = await eventually(() => Notification.findOne({ type: "ambulance.accepted" }));
  assert.match(patientNote.body, /UP53CD5678/);
});

test("patient and family track the ambulance live; the trip needs the pickup code", { skip }, async () => {
  await request("POST", `/ambulance-partner/vehicles/${ids.vehicleB}/location`, { latitude: 26.775, longitude: 83.38 }, tokens.providerB);
  const mine = (await request("GET", `/ambulance/bookings/${ids.booking}`, undefined, tokens.patient)).body.booking;
  assert.equal(mine.status, "accepted");
  assert.equal(mine.tracking.crew.vehicleNumber, "UP53CD5678");
  assert.equal(mine.tracking.crew.driverMobile, "9876500003");
  assert.equal(mine.tracking.ambulance.isLive, true);
  assert.equal(mine.tracking.eta.to, "pickup");
  assert.ok(mine.tracking.eta.minutes >= 1);
  assert.equal((await request("GET", `/ambulance/bookings/${ids.booking}`, undefined, tokens.patient2)).status, 404, "other patients cannot see it");

  const token = ids.sharePath.split("/").pop();
  const family = await request("GET", `/ambulance/track/${token}`);
  assert.equal(family.status, 200);
  assert.equal(family.body.patientFirstName, "Ravi");
  assert.equal(family.body.tracking.crew.vehicleNumber, "UP53CD5678");
  assert.equal(family.body.tracking.crew.driverName, "Kamal", "family sees the driver's first name only");
  assert.equal(family.body.tracking.crew.driverMobile, undefined);
  assert.equal(JSON.stringify(family.body).includes(ids.pickupCode), false, "the pickup code never reaches the family link");
  assert.equal(JSON.stringify(family.body).includes("9333300001"), false);
  assert.equal((await request("GET", `/ambulance/track/${"0".repeat(48)}`)).status, 404);

  assert.equal((await request("PATCH", `/ambulance-partner/trips/${ids.booking}/arrived`, undefined, tokens.providerA)).status, 404, "only the crew that accepted");
  assert.equal((await request("PATCH", `/ambulance-partner/trips/${ids.booking}/arrived`, undefined, tokens.providerB)).status, 200);
  const wrong = await request("PATCH", `/ambulance-partner/trips/${ids.booking}/start`, { code: ids.pickupCode === "1111" ? "2222" : "1111" }, tokens.providerB);
  assert.equal(wrong.status, 400);
  assert.equal((await request("PATCH", `/ambulance-partner/vehicles/${ids.vehicleB}/online`, { isOnline: false }, tokens.providerB)).status, 409, "cannot go offline mid-trip");
  assert.equal((await request("PATCH", `/ambulance-partner/trips/${ids.booking}/start`, { code: ids.pickupCode }, tokens.providerB)).status, 200);
  assert.equal((await request("POST", `/ambulance/bookings/${ids.booking}/cancel`, undefined, tokens.patient)).status, 409, "no cancelling once on the way to hospital");

  // Safety: the family raises an alert from the link, admins are told at once.
  const alert = await request("POST", `/ambulance/track/${token}/safety`, { message: "Ambulance is going the wrong way" });
  assert.equal(alert.status, 200);
  const adminNote = await eventually(() => Notification.findOne({ user: ids.admin, type: "ambulance.safety" }));
  assert.match(adminNote.body, /wrong way/);
  const monitor = await request("GET", "/admin/ambulance/bookings?scope=active", undefined, tokens.admin);
  assert.equal(monitor.body.bookings[0].openAlerts, 1);
  assert.equal((await request("GET", "/admin/overview", undefined, tokens.admin)).body.ambulance.openSafetyAlerts, 1);
  assert.equal((await request("PATCH", `/admin/ambulance/bookings/${ids.booking}/safety/resolve`, undefined, tokens.admin)).status, 200);
  assert.equal((await request("GET", `/ambulance/track/${token}`)).body.tracking.hasOpenSafetyAlert, false);

  const done = await request("PATCH", `/ambulance-partner/trips/${ids.booking}/complete`, undefined, tokens.providerB);
  assert.equal(done.status, 200);
  const closed = (await request("GET", `/ambulance/bookings/${ids.booking}`, undefined, tokens.patient)).body.booking;
  assert.equal(closed.status, "completed");
  assert.equal(closed.fare.final, closed.fare.estimate, "the crew cannot raise the fare");
  assert.equal(closed.pickupCode, undefined);
  assert.equal((await request("GET", `/ambulance/track/${token}`)).status, 200, "the family link still works for a while");
  await AmbulanceBooking.updateOne({ _id: ids.booking }, { $set: { shareExpiresAt: new Date(Date.now() - 1000) } });
  assert.equal((await request("GET", `/ambulance/track/${token}`)).status, 404, "then it expires");
  assert.equal((await request("POST", `/ambulance/bookings/${ids.booking}/rating`, { rating: 5 }, tokens.patient)).status, 200);
});

test("the crew records cash, the provider sees earnings, and nearby hospitals are listed", { skip }, async () => {
  assert.equal((await request("PATCH", `/ambulance-partner/trips/${ids.booking}/cash`, undefined, tokens.providerA)).status, 404, "only the trip's crew");
  assert.equal((await request("PATCH", `/ambulance-partner/trips/${ids.booking}/cash`, undefined, tokens.providerB)).status, 200);
  assert.equal((await request("PATCH", `/ambulance-partner/trips/${ids.booking}/cash`, undefined, tokens.providerB)).status, 409, "already paid");
  const mine = (await request("GET", `/ambulance/bookings/${ids.booking}`, undefined, tokens.patient)).body.booking;
  assert.equal(mine.paymentStatus, "paid");
  assert.equal(mine.canPayOnline, false);
  assert.equal((await request("POST", `/ambulance/bookings/${ids.booking}/payment`, undefined, tokens.patient)).status, 409);

  const earnings = await request("GET", "/earnings/me", undefined, tokens.providerB);
  assert.equal(earnings.status, 200);
  assert.equal(earnings.body.summary.count, 1);
  assert.equal(earnings.body.summary.gross, mine.fare.final);
  assert.equal(earnings.body.rows[0].collectedBy, "you");
  const platform = await request("GET", "/admin/earnings", undefined, tokens.admin);
  assert.equal(platform.body.ambulanceTrips.count, 1);

  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith("http://overpass.test")) {
      return new Response(JSON.stringify({
        elements: [
          { type: "node", id: 1, lat: 26.79, lon: 83.39, tags: { name: "Far Clinic Hospital" } },
          { type: "node", id: 2, lat: 26.765, lon: 83.372, tags: { name: "District Hospital", emergency: "yes", phone: "0551-2333333" } },
          { type: "way", id: 3, center: { lat: 26.761, lon: 83.371 }, tags: {} },
        ],
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    return realFetch(url, options);
  };
  try {
    const hospitals = await request("GET", "/ambulance/hospitals?latitude=26.76&longitude=83.37");
    assert.equal(hospitals.status, 200);
    assert.deepEqual(hospitals.body.hospitals.map((hospital) => hospital.name), ["District Hospital", "Far Clinic Hospital"], "emergency first; unnamed skipped");
    assert.equal(hospitals.body.hospitals[0].phone, "0551-2333333");
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.equal((await request("GET", "/ambulance/hospitals?latitude=abc")).status, 400);
});

test("changing the driver sends the ambulance back for verification", { skip }, async () => {
  const changed = await request("PATCH", `/ambulance-partner/vehicles/${ids.vehicleA}`, {
    driver: { name: "New Driver", mobile: "9876500009", licenseNumber: "UP5320200011111" },
  }, tokens.providerA);
  assert.equal(changed.status, 200);
  assert.equal(changed.body.vehicle.status, "pending");
  assert.equal(changed.body.vehicle.isOnline, false);
  assert.deepEqual(changed.body.vehicle.missingDocuments.sort(), ["driver_license", "driver_photo", "police_verification"]);
});

test("unanswered offers move on, and with no ambulance the patient is sent to 108", { skip }, async () => {
  const sos = await request("POST", "/ambulance/bookings", { isEmergency: true, pickup: PICKUP }, tokens.patient2);
  assert.equal(sos.status, 201);
  assert.equal(sos.body.booking.ambulanceType, "any");
  assert.equal(sos.body.booking.fare.distanceKm, null);
  const id = sos.body.booking._id;
  let booking = await AmbulanceBooking.findById(id);
  assert.equal(String(booking.offeredVehicle), ids.vehicleB, "A is pending review, so B is offered");

  await AmbulanceBooking.updateOne({ _id: id }, { $set: { offerExpiresAt: new Date(Date.now() - 1000) } });
  await sweepAmbulanceRequests();
  booking = await AmbulanceBooking.findById(id);
  assert.equal(booking.offeredVehicle, null, "the timed-out ambulance is skipped");
  assert.ok(booking.declinedVehicles.map(String).includes(ids.vehicleB));

  await AmbulanceBooking.updateOne({ _id: id }, { $set: { searchStartedAt: new Date(Date.now() - 60 * 60_000) } });
  await sweepAmbulanceRequests();
  booking = await AmbulanceBooking.findById(id);
  assert.equal(booking.status, "no_ambulance");
  const told = await eventually(() => Notification.findOne({ type: "ambulance.none" }));
  assert.match(told.body, /108/);
});
