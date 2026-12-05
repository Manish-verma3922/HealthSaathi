// Emails with PDFs (order bill, e-prescription), the admin's "new partner" email and daily summary.
// Run with TEST_MONGODB_URI set, like the other database tests.
import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import User from "../models/User.js";
import Pharmacy from "../models/Pharmacy.js";
import Medicine from "../models/Medicine.js";
import Order from "../models/Order.js";
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import { notifyAdminsNewPartner, notifyAppointmentUpdate, notifyOrderDelivered } from "../utils/notify.js";
import { sendDailySummary } from "../utils/dailySummary.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";

const outbox = [];
const realFetch = globalThis.fetch;
let admin;
let patient;

before(async () => {
  if (skip) return;
  Object.assign(process.env, {
    NODE_ENV: "test",
    JWT_SECRET: process.env.JWT_SECRET || "email-feature-test-secret-with-32-chars",
    RESEND_API_KEY: "re_test",
    RESEND_API_URL: "https://resend.test",
  });
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith("https://resend.test")) {
      outbox.push(JSON.parse(options.body));
      return new Response(JSON.stringify({ id: "email" }), { status: 200 });
    }
    return realFetch(url, options);
  };
  await mongoose.connect(baseUri, { dbName: `healthsathi_email_${Date.now()}` });
  admin = await User.create({ fullName: "Admin", email: "admin@example.com", mobile: "9000000001", password: "admin-password", role: "admin", adminCodeHash: "x" });
  patient = await User.create({ fullName: "Asha Patient", email: "asha@example.com", mobile: "9000000002", password: "patient-password", role: "patient" });
});

beforeEach(() => {
  outbox.length = 0;
});

after(async () => {
  if (skip) return;
  globalThis.fetch = realFetch;
  delete process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_URL;
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const isPdf = (file) => Buffer.from(file.content, "base64").subarray(0, 5).toString() === "%PDF-";

test("a delivered order emails the patient the bill as a PDF", { skip }, async () => {
  const pharmacy = await Pharmacy.create({ name: "Bill Pharmacy", address: "Station Road", latitude: 26.76, longitude: 83.37 });
  const medicine = await Medicine.create({ name: "Paracetamol", brand: "Test", category: "Pain Relief", price: 35, originalPrice: 40, pharmacy: pharmacy._id, stockQuantity: 5 });
  const order = await Order.create({
    customer: patient._id, pharmacy: pharmacy._id, status: "delivered", deliveredAt: new Date(),
    items: [{ medicine: medicine._id, name: "Paracetamol", quantity: 2, unitPrice: 35, lineTotal: 70 }],
    subtotal: 70, total: 70, delivery: { mode: "address", address: "12 Test Street" },
  });
  await notifyOrderDelivered(order);
  const email = outbox.find((item) => item.to[0] === "asha@example.com");
  assert.ok(email, "the patient gets an email");
  assert.equal(email.attachments.length, 1);
  assert.match(email.attachments[0].filename, /^Receipt-.+\.pdf$/);
  assert.ok(isPdf(email.attachments[0]));
  assert.match(email.text, /attached/);
});

test("an issued e-prescription is emailed to the patient as a PDF", { skip }, async () => {
  const doctor = await DoctorProfile.create({ name: "Dr. Mail", registrationNumber: "MAIL-1", specialization: "General", qualification: "MBBS", experience: 5, consultationFee: 300 });
  const appointment = await Appointment.create({
    patient: patient._id, doctor: doctor._id, scheduledAt: new Date(Date.now() - 3_600_000), status: "completed",
    ePrescription: { diagnosis: "Fever", items: [{ name: "Paracetamol 500mg", dosage: "1 tablet", frequency: "Twice a day", durationDays: 3 }], issuedAt: new Date() },
  });
  await notifyAppointmentUpdate(appointment, "Dr. Mail");
  const email = outbox.find((item) => item.to[0] === "asha@example.com");
  assert.equal(email.subject, "Your prescription is ready");
  assert.match(email.attachments[0].filename, /^Prescription-.+\.pdf$/);
  assert.ok(isPdf(email.attachments[0]));

  // A plain completed visit without a prescription sends no email.
  outbox.length = 0;
  const plain = await Appointment.create({ patient: patient._id, doctor: doctor._id, scheduledAt: new Date(Date.now() - 7_200_000), status: "completed" });
  await notifyAppointmentUpdate(plain, "Dr. Mail");
  assert.equal(outbox.length, 0);
});

test("admins are emailed when a partner signs up", { skip }, async () => {
  const doctorUser = await User.create({ fullName: "Dr. New", email: "newdoc@example.com", mobile: "9000000003", password: "doctor-password", role: "doctor" });
  await notifyAdminsNewPartner(doctorUser);
  const email = outbox.find((item) => item.to[0] === admin.email);
  assert.equal(email.subject, "New doctor signed up: Dr. New");
  assert.match(email.text, /newdoc@example\.com/);

  outbox.length = 0;
  await notifyAdminsNewPartner(patient);
  assert.equal(outbox.length, 0, "patients do not need approval");
});

test("the daily summary goes to admins once a day, after the set hour", { skip }, async () => {
  process.env.DAILY_SUMMARY_HOUR = "21";
  const morning = new Date("2026-12-10T09:00:00+05:30");
  const night = new Date("2026-12-10T21:05:00+05:30");
  assert.equal(await sendDailySummary(morning), false, "not before 9 PM");
  assert.equal(await sendDailySummary(night), true);
  assert.equal(await sendDailySummary(new Date("2026-12-10T21:06:00+05:30")), false, "only once a day");
  const email = outbox.find((item) => item.to[0] === admin.email);
  assert.match(email.subject, /^Daily summary:/);
  assert.match(email.text, /Medicine orders:/);
  assert.match(email.text, /Waiting for your approval/);

  process.env.DAILY_SUMMARY_HOUR = "off";
  assert.equal(await sendDailySummary(new Date("2026-12-11T22:00:00+05:30")), false, "can be turned off");
  delete process.env.DAILY_SUMMARY_HOUR;
});
