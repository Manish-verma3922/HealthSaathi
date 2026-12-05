// Lab partners: registration, admin verification and the booking status rules.
// The HTTP tests run only when TEST_MONGODB_URI is set (see integration.test.js).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import Notification from "../models/Notification.js";
import ServiceArea from "../models/ServiceArea.js";
import User from "../models/User.js";
import { canMoveLabBooking } from "../models/LabBooking.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";
const PASSWORD = "lab-test-password";

let server;
let baseUrl;
const tokens = {};

const request = async (method, path, body, token) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
};

const labSignup = (overrides = {}) => ({
  fullName: "Sunita Lab Owner",
  email: "lab-owner@example.com",
  mobile: "9222200001",
  password: PASSWORD,
  role: "lab_partner",
  acceptedTerms: true,
  profile: {
    labName: "Sahi Diagnostics",
    labLicenseNumber: "UP-LAB-0001",
    nablNumber: "MC-1234",
    pathologistName: "Dr. Anil Gupta, MD Pathology",
    labAddress: "Near Golghar Chauraha",
    city: "Gorakhpur",
    state: "Uttar Pradesh",
    pincode: "273001",
    // Must be ignored: a lab cannot list itself.
    isListed: true,
  },
  ...overrides,
});

before(async () => {
  if (skip) return;
  Object.assign(process.env, {
    JWT_SECRET: process.env.JWT_SECRET || "integration-test-secret-with-at-least-32-chars",
    NODE_ENV: "test",
    AUTH_RATE_LIMIT: "1000",
    API_RATE_LIMIT: "100000",
    SIGNUP_VERIFICATION: "off",
  });
  await mongoose.connect(baseUri, { dbName: `healthsathi_labs_${Date.now()}` });
  // Unique indexes must exist before the duplicate-licence checks run.
  await Promise.all([User.init(), LabPartnerProfile.init()]);
  const { default: app } = await import("../app.js");
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  await ServiceArea.create({ areaId: "gkp", name: "Gorakhpur", latitude: 26.76, longitude: 83.37, radiusKm: 15 });
  const admin = await User.create({ fullName: "Admin", email: "lab-admin@example.com", mobile: "9222200009", password: PASSWORD, role: "admin" });
  const jwt = (await import("jsonwebtoken")).default;
  tokens.admin = jwt.sign({ sub: String(admin._id), v: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" });
});

after(async () => {
  if (skip) return;
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("lab booking statuses move only forward along the allowed path", () => {
  assert.ok(canMoveLabBooking("pending", "confirmed"));
  assert.ok(canMoveLabBooking("confirmed", "sample_collected"), "lab visits skip the collector");
  assert.ok(canMoveLabBooking("processing", "report_ready"));
  assert.ok(canMoveLabBooking("sample_rejected", "rescheduled"));
  assert.equal(canMoveLabBooking("pending", "report_ready"), false);
  assert.equal(canMoveLabBooking("sample_collected", "cancelled"), false, "no cancelling after collection");
  assert.equal(canMoveLabBooking("completed", "processing"), false);
  assert.equal(canMoveLabBooking("unknown", "confirmed"), false);
});

test("a lab registers, waits for verification, and an admin approves it", { skip }, async () => {
  const missing = await request("POST", "/auth/register", labSignup({ email: "x@example.com", mobile: "9222200002", profile: { labName: "No License" } }));
  assert.equal(missing.status, 400, "license, pathologist and address are required");

  const registered = await request("POST", "/auth/register", labSignup());
  assert.equal(registered.status, 201);
  assert.equal(registered.body.user.role, "lab_partner");
  tokens.lab = registered.body.token;

  const me = await request("GET", "/auth/me", undefined, tokens.lab);
  assert.equal(me.body.profile.labName, "Sahi Diagnostics");
  assert.equal(me.body.profile.pathologistName, "Dr. Anil Gupta, MD Pathology");
  assert.equal(me.body.profile.nablNumber, "MC-1234");
  assert.equal(me.body.profile.labLicenseNumber, "UP-LAB-0001");
  assert.equal(me.body.profile.isListed, false, "labs cannot list themselves");

  const duplicate = await request("POST", "/auth/register", labSignup({ email: "lab2@example.com", mobile: "9222200003" }));
  assert.notEqual(duplicate.status, 201, "a license number is used once");

  const updated = await request("PATCH", "/auth/me", { profile: { labLicenseNumber: "CHANGED", labName: "Sahi Diagnostics & Pathology" } }, tokens.lab);
  assert.equal(updated.body.profile.labName, "Sahi Diagnostics & Pathology");
  assert.equal(updated.body.profile.labLicenseNumber, "UP-LAB-0001", "license is fixed after registration");

  assert.equal((await request("GET", "/admin/labs", undefined, tokens.lab)).status, 403);
  const overview = await request("GET", "/admin/overview", undefined, tokens.admin);
  assert.equal(overview.body.pending.labs, 1);

  const pending = await request("GET", "/admin/labs?status=pending", undefined, tokens.admin);
  assert.equal(pending.body.count, 1);
  const labId = pending.body.labs[0]._id;
  assert.equal(pending.body.labs[0].user.email, "lab-owner@example.com");

  const noPin = await request("POST", `/admin/labs/${labId}/approve`, {}, tokens.admin);
  assert.equal(noPin.status, 400);
  const outside = await request("POST", `/admin/labs/${labId}/approve`, { latitude: 28.61, longitude: 77.2 }, tokens.admin);
  assert.equal(outside.status, 422, "Delhi is outside the Gorakhpur service area");
  assert.equal((await request("POST", "/admin/labs/not-an-id/approve", { latitude: 26.76, longitude: 83.37 }, tokens.admin)).status, 400);

  const approved = await request("POST", `/admin/labs/${labId}/approve`, { latitude: 26.765, longitude: 83.372 }, tokens.admin);
  assert.equal(approved.status, 200);
  assert.equal(approved.body.lab.isListed, true);
  const owner = await User.findOne({ email: "lab-owner@example.com" });
  assert.equal(owner.isVerified, true);
  const end = Date.now() + 3000;
  let note;
  while (!note && Date.now() < end) {
    note = await Notification.findOne({ user: owner._id });
    if (!note) await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.ok(note, "the lab is told it was verified");

  const suspended = await request("PATCH", `/admin/labs/${labId}/suspend`, undefined, tokens.admin);
  assert.equal(suspended.status, 200);
  assert.equal((await LabPartnerProfile.findById(labId)).isListed, false);
  assert.equal((await User.findById(owner._id)).isVerified, false);
});

test("admins build the test catalogue and patients compare lab prices", { skip }, async () => {
  const LabOffering = (await import("../models/LabOffering.js")).default;
  assert.equal((await request("POST", "/admin/lab-tests/import-starter", undefined, tokens.lab)).status, 403);

  const imported = await request("POST", "/admin/lab-tests/import-starter", undefined, tokens.admin);
  assert.equal(imported.status, 200);
  assert.ok(imported.body.added >= 20);
  const again = await request("POST", "/admin/lab-tests/import-starter", undefined, tokens.admin);
  assert.equal(again.body.added, 0, "importing twice adds nothing");

  const fullBody = (await request("GET", "/lab-tests/full-body-checkup")).body.test;
  assert.equal(fullBody.isPackage, true);
  assert.ok(fullBody.includes.some((test) => test.name.startsWith("Complete Blood Count")));
  assert.equal(fullBody.fastingRequired, true);

  // Search by name or alias, filter by category and type.
  const cbc = await request("GET", "/lab-tests?search=hemogram");
  assert.equal(cbc.body.tests[0].slug, "cbc");
  const thyroid = await request("GET", "/lab-tests?category=thyroid&type=test");
  assert.ok(thyroid.body.tests.length >= 2 && thyroid.body.tests.every((test) => test.category === "thyroid" && !test.isPackage));
  const categories = (await request("GET", "/lab-tests/categories")).body.categories;
  assert.ok(categories.some((category) => category.id === "diabetes" && category.count >= 4));

  // Admin adds and edits a test; packages accept only single tests.
  assert.equal((await request("POST", "/admin/lab-tests", { name: "X" }, tokens.admin)).status, 400);
  const created = await request("POST", "/admin/lab-tests", {
    name: "Iron Studies", category: "blood", aliases: "Iron, Ferritin", fastingRequired: true, fastingHours: 8, reportTimeHours: 24,
  }, tokens.admin);
  assert.equal(created.status, 201);
  assert.equal(created.body.test.slug, "iron-studies");
  assert.deepEqual(created.body.test.aliases, ["Iron", "Ferritin"]);
  const badPackage = await request("POST", "/admin/lab-tests", {
    name: "Bad Package", category: "blood", isPackage: true, includes: [fullBody._id],
  }, tokens.admin);
  assert.equal(badPackage.status, 400, "a package cannot include another package");
  const hidden = await request("PATCH", `/admin/lab-tests/${created.body.test._id}`, { isActive: false }, tokens.admin);
  assert.equal(hidden.status, 200);
  assert.equal((await request("GET", "/lab-tests/iron-studies")).status, 404, "inactive tests are hidden");
  const cbcId = cbc.body.tests[0]._id;
  const cbcToPackage = await request("PATCH", `/admin/lab-tests/${cbcId}`, { isPackage: true }, tokens.admin);
  assert.equal(cbcToPackage.status, 400, "a test inside a package cannot become a package");

  // Two listed labs in Gorakhpur price CBC; the suspended lab's price is never shown.
  const makeLab = async (n, extra) => {
    const owner = await User.create({ fullName: `Lab ${n}`, email: `lab${n}@example.com`, mobile: `92233000${n}`, password: PASSWORD, role: "lab_partner" });
    return LabPartnerProfile.create({
      user: owner._id, labName: `Lab ${n}`, labLicenseNumber: `LIC-${n}`, pathologistName: "Dr. P", labAddress: "Main Road",
      city: "Gorakhpur", state: "UP", pincode: "273001", ...extra,
    });
  };
  const near = await makeLab(1, { isListed: true, latitude: 26.761, longitude: 83.371, nablNumber: "MC-9", homeCollection: { isAvailable: true } });
  const far = await makeLab(2, { isListed: true, latitude: 26.82, longitude: 83.41 });
  const suspended = await LabPartnerProfile.findOne({ labName: /Sahi/ });
  await LabOffering.create([
    { lab: near._id, test: cbcId, price: 350, mrp: 500 },
    { lab: far._id, test: cbcId, price: 250, homeCollection: false },
    { lab: suspended._id, test: cbcId, price: 99 },
  ]);

  const listed = (await request("GET", "/lab-tests?search=cbc")).body.tests[0];
  assert.equal(listed.fromPrice, 250);
  assert.equal(listed.labCount, 2);

  const compare = await request("GET", "/lab-tests/cbc?latitude=26.76&longitude=83.37");
  assert.deepEqual(compare.body.labs.map((option) => option.price), [250, 350], "cheapest first");
  assert.equal(compare.body.labs[1].mrp, 500);
  assert.equal(compare.body.labs[1].homeCollection, true);
  assert.equal(compare.body.labs[1].lab.isNabl, true);
  assert.equal(compare.body.labs[0].homeCollection, false);
  const nearest = await request("GET", "/lab-tests/cbc?latitude=26.76&longitude=83.37&sortBy=distance");
  assert.equal(nearest.body.labs[0].lab.labName, "Lab 1");

  const outside = await request("GET", "/lab-tests?latitude=28.61&longitude=77.2");
  assert.equal(outside.body.available, false);
  assert.equal((await request("GET", "/lab-tests/cbc?latitude=28.61&longitude=77.2")).body.labs.length, 0);
  assert.equal((await request("GET", "/lab-tests?latitude=abc&longitude=1")).status, 400);
});

const eventuallyFind = async (find, timeoutMs = 3000) => {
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

test("a lab sets prices and hours, a patient books, and the report reaches patient and doctor", { skip }, async () => {
  const LabBooking = (await import("../models/LabBooking.js")).default;
  const DoctorProfile = (await import("../models/DoctorProfile.js")).default;
  const Appointment = (await import("../models/Appointment.js")).default;
  const PDF = `data:application/pdf;base64,${Buffer.from("%PDF-1.4 test report").toString("base64")}`;

  tokens.labOne = (await request("POST", "/auth/login", { email: "lab1@example.com", password: PASSWORD })).body.token;
  const status = await request("GET", "/lab-partner/status", undefined, tokens.labOne);
  assert.equal(status.status, 200);
  assert.ok(status.body.catalogue.length > 10);
  const cbc = status.body.catalogue.find((test) => test.slug === "cbc");
  const tsh = status.body.catalogue.find((test) => test.slug === "tsh");

  // Open every day, 30-minute slots, 2 bookings per slot; home collection within 10 km.
  const everyDay = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: "00:00", end: "23:30" }));
  assert.equal((await request("PATCH", "/lab-partner/settings", { availability: { slotMinutes: 7, weekly: everyDay } }, tokens.labOne)).status, 400);
  const saved = await request("PATCH", "/lab-partner/settings", {
    availability: { slotMinutes: 30, slotCapacity: 2, weekly: everyDay },
    homeCollection: { isAvailable: true, radiusKm: 10, baseCharge: 50, perKmCharge: 10 },
  }, tokens.labOne);
  assert.equal(saved.status, 200);
  assert.equal((await request("PUT", `/lab-partner/offerings/${tsh._id}`, { price: 300, mrp: 200 }, tokens.labOne)).status, 400, "MRP below price");
  assert.equal((await request("PUT", `/lab-partner/offerings/${tsh._id}`, { price: 300, mrp: 450 }, tokens.labOne)).status, 200);
  assert.equal((await request("PUT", `/lab-partner/offerings/${cbc._id}`, { price: 320 }, tokens.labOne)).status, 200, "price updated");
  const compare = await request("GET", "/lab-tests/cbc");
  assert.equal(compare.body.labs.find((option) => option.lab.labName === "Lab 1").price, 320);

  tokens.patient = await registerPatient("lab-patient@example.com", "9222200050", "Ravi Kumar");
  const lab = await LabPartnerProfile.findOne({ labName: "Lab 1" });
  const tomorrow = new Date(Date.now() + 86_400_000 + 330 * 60_000).toISOString().slice(0, 10);
  const slots = (await request("GET", `/lab-bookings/labs/${lab._id}/slots?date=${tomorrow}`)).body.slots;
  const slot = slots.find((item) => item.isAvailable);
  assert.equal(slot.placesLeft, 2);

  const base = { labId: lab._id, testIds: [cbc._id, tsh._id], scheduledAt: slot.startsAt };
  const far = await request("POST", "/lab-bookings", { ...base, collectionType: "home", address: "12 Test Street, Gorakhpur", latitude: 28.6, longitude: 77.2 }, tokens.patient);
  assert.equal(far.status, 400, "too far for home collection");
  const past = await request("POST", "/lab-bookings", { ...base, collectionType: "lab_visit", scheduledAt: "2020-01-01T00:00:00.000Z" }, tokens.patient);
  assert.equal(past.status, 409, "past slot");
  const booked = await request("POST", "/lab-bookings", {
    ...base, collectionType: "home", address: "12 Test Street, Gorakhpur", latitude: 26.76, longitude: 83.37, sharedWithDoctors: true,
  }, tokens.patient);
  assert.equal(booked.status, 201);
  const booking = booked.body.booking;
  assert.equal(booking.testsTotal, 620);
  assert.ok(booking.collectionCharge >= 50);
  assert.equal(booking.total, booking.testsTotal + booking.collectionCharge);
  assert.equal(booking.status, "pending");
  // A second booking fills the slot.
  assert.equal((await request("POST", "/lab-bookings", { ...base, testIds: [cbc._id], collectionType: "lab_visit" }, tokens.patient)).status, 201);
  assert.equal((await request("POST", "/lab-bookings", { ...base, testIds: [cbc._id], collectionType: "lab_visit" }, tokens.patient)).status, 409, "slot full");

  const id = booking._id;
  const labBookings = await request("GET", "/lab-partner/bookings?scope=active", undefined, tokens.labOne);
  assert.equal(labBookings.body.count, 2);
  assert.equal((await request("PATCH", `/lab-partner/bookings/${id}`, { status: "report_ready" }, tokens.labOne)).status, 409, "no skipping steps");
  assert.equal((await request("PATCH", `/lab-partner/bookings/${id}`, { status: "confirmed" }, tokens.labOne)).status, 200);
  assert.equal((await request("PATCH", `/lab-partner/bookings/${id}`, { status: "collector_assigned", collector: { name: "Amit", mobile: "123" } }, tokens.labOne)).status, 400);
  assert.equal((await request("PATCH", `/lab-partner/bookings/${id}`, { status: "collector_assigned", collector: { name: "Amit Verma", mobile: "9876511111" } }, tokens.labOne)).status, 200);
  const told = await eventuallyFind(() => Notification.findOne({ type: "lab.collector_assigned" }));
  assert.match(told.body, /Amit Verma/);
  assert.equal((await request("PATCH", `/lab-partner/bookings/${id}`, { status: "sample_collected" }, tokens.labOne)).status, 200);
  assert.equal((await request("POST", `/lab-bookings/${id}/cancel`, undefined, tokens.patient)).status, 409, "no cancel after collection");

  assert.equal((await request("POST", `/lab-partner/bookings/${id}/report`, { data: PDF }, tokens.labOne)).status, 400, "pathologist must verify");
  const notPdf = await request("POST", `/lab-partner/bookings/${id}/report`, { data: `data:image/png;base64,${Buffer.from("xx").toString("base64")}`, confirmVerified: true }, tokens.labOne);
  assert.equal(notPdf.status, 415);
  const uploaded = await request("POST", `/lab-partner/bookings/${id}/report`, { data: PDF, fileName: "cbc.pdf", confirmVerified: true }, tokens.labOne);
  assert.equal(uploaded.status, 201);
  assert.equal(uploaded.body.booking.status, "report_ready");
  assert.ok(await eventuallyFind(() => Notification.findOne({ type: "lab.report_ready" })));

  const mine = await request("GET", `/lab-bookings/${id}`, undefined, tokens.patient);
  assert.equal(mine.body.booking.hasReport, true);
  assert.equal(mine.body.booking.report.fileId, undefined);
  const file = await fetch(`${baseUrl}/lab-bookings/${id}/report`, { headers: { Authorization: `Bearer ${tokens.patient}` } });
  assert.equal(file.status, 200);
  assert.equal(file.headers.get("content-type"), "application/pdf");
  const other = await registerPatient("lab-other@example.com", "9222200051", "Other Patient");
  assert.equal((await fetch(`${baseUrl}/lab-bookings/${id}/report`, { headers: { Authorization: `Bearer ${other}` } })).status, 404);

  // A doctor consulting this patient sees the shared report, and loses it when sharing stops.
  const doctorUser = await User.create({ fullName: "Dr. Lab", email: "lab-doctor@example.com", mobile: "9222200052", password: PASSWORD, role: "doctor" });
  const doctor = await DoctorProfile.create({ user: doctorUser._id, name: "Dr. Lab", registrationNumber: "LAB-DOC", specialization: "General", qualification: "MBBS", experience: 5, consultationFee: 300, isListed: true });
  const patientUser = await User.findOne({ email: "lab-patient@example.com" });
  const appointment = await Appointment.create({ patient: patientUser._id, doctor: doctor._id, scheduledAt: new Date(), status: "confirmed", fee: 300 });
  const doctorToken = (await request("POST", "/auth/login", { email: "lab-doctor@example.com", password: PASSWORD })).body.token;
  const health = await request("GET", `/consultations/${appointment._id}/health`, undefined, doctorToken);
  assert.equal(health.body.labReports.length, 1);
  const doctorFile = await fetch(`${baseUrl}/consultations/${appointment._id}/health/lab-reports/${id}/file`, { headers: { Authorization: `Bearer ${doctorToken}` } });
  assert.equal(doctorFile.status, 200);
  await request("PATCH", `/lab-bookings/${id}/sharing`, { sharedWithDoctors: false }, tokens.patient);
  assert.equal((await request("GET", `/consultations/${appointment._id}/health`, undefined, doctorToken)).body.labReports.length, 0);

  assert.equal((await request("PATCH", `/lab-partner/bookings/${id}`, { status: "completed" }, tokens.labOne)).status, 200);
  const earnings = await request("GET", "/earnings/me", undefined, tokens.labOne);
  assert.equal(earnings.body.summary.count, 1);
  assert.equal(earnings.body.summary.gross, booking.total);
  assert.equal(earnings.body.rows[0].collectedBy, "you", "cash at collection stays with the lab");

  // A booking not yet collected can still be cancelled.
  const second = (await LabBooking.findOne({ _id: { $ne: id }, patient: patientUser._id }))._id;
  assert.equal((await request("POST", `/lab-bookings/${second}/cancel`, undefined, tokens.patient)).status, 200);
});
