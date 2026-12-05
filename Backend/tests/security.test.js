// Sessions, admin second step, account deletion, licences, prescription limits,
// order complaints and the data-access log.
// Runs against a real MongoDB when TEST_MONGODB_URI is set (see integration.test.js).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import mongoose from "mongoose";
import Medicine from "../models/Medicine.js";
import Pharmacy from "../models/Pharmacy.js";
import ServiceArea from "../models/ServiceArea.js";
import User from "../models/User.js";
import Order from "../models/Order.js";
import OtpCode from "../models/OtpCode.js";
import RefreshToken from "../models/RefreshToken.js";
import Prescription from "../models/Prescription.js";
import DoctorProfile from "../models/DoctorProfile.js";
import { hashAdminCode } from "../utils/adminCode.js";
import { gstSummary, splitGst } from "../utils/orderReceiptPdf.js";
import { applyMedicineSafety } from "../ai-assistant/services/assistant.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";

let server;
let baseUrl;
let pharmacy;
let medicine;
let rxMedicine;

const request = async (method, path, body, token) => {
  if (path === "/auth/register" && body && body.acceptedTerms === undefined) body = { ...body, acceptedTerms: true };
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
};

let counter = 0;
const newPatient = async (overrides = {}) => {
  counter += 1;
  const account = {
    fullName: `Patient ${counter}`,
    email: `patient${counter}@example.com`,
    mobile: `98700${String(counter).padStart(5, "0")}`,
    password: "patient-password",
    role: "patient",
    profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" },
    ...overrides,
  };
  const registered = await request("POST", "/auth/register", account);
  assert.equal(registered.status, 201, JSON.stringify(registered.body));
  return { ...registered.body, account };
};

const adminCode = "HSA-SECU-RITY-2345";
const makeAdmin = async (email = "sec-admin@example.com") => {
  await User.create({
    fullName: "Security Admin", email, mobile: `90000${String(Date.now()).slice(-5)}`, password: "admin-password", role: "admin",
    adminCodeHash: await hashAdminCode(adminCode),
  });
  const login = await request("POST", "/auth/admin/login", { email, password: "admin-password", accessCode: adminCode });
  assert.equal(login.status, 200);
  return login.body.token;
};

const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("image bytes")]);
const pngData = `data:image/png;base64,${png.toString("base64")}`;
const delivery = { mode: "address", address: "12 Test Street, Gorakhpur", latitude: 26.77, longitude: 83.38 };

before(async () => {
  if (skip) return;
  process.env.JWT_SECRET ||= "integration-test-secret-with-at-least-32-chars";
  process.env.NODE_ENV = "test";
  process.env.AUTH_RATE_LIMIT = "1000";
  process.env.ADMIN_LOGIN_RATE_LIMIT = "1000";
  process.env.API_RATE_LIMIT = "100000";
  process.env.SIGNUP_VERIFICATION = "off";
  await mongoose.connect(baseUri, { dbName: `healthsathi_security_${Date.now()}` });
  const { default: app } = await import("../app.js");
  server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  await ServiceArea.create({ areaId: "gorakhpur", name: "Gorakhpur", latitude: 26.76, longitude: 83.37, radiusKm: 15 });
  pharmacy = await Pharmacy.create({ name: "Sec Pharmacy", address: "Station Road", stationId: "gorakhpur", latitude: 26.76, longitude: 83.37 });
  medicine = await Medicine.create({ name: "Paracetamol", brand: "T", category: "Pain", price: 112, originalPrice: 120, pharmacy: pharmacy._id, stockQuantity: 50 });
  rxMedicine = await Medicine.create({
    name: "Amoxicillin", brand: "T", category: "Antibiotics", price: 90, originalPrice: 100,
    pharmacy: pharmacy._id, stockQuantity: 50, prescriptionRequired: true,
  });
});

after(async () => {
  if (skip) return;
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("GST is split out of GST-inclusive prices", () => {
  assert.deepEqual(splitGst(112, 12), { taxable: 100, tax: 12 });
  const summary = gstSummary([{ lineTotal: 112, gstRate: 12 }, { lineTotal: 105, gstRate: 5 }, { lineTotal: 50 }]);
  assert.equal(summary.taxable, 100 + 100 + 44.64);
  assert.equal(summary.slabs.length, 2);
  assert.equal(summary.tax, Math.round((12 + 5 + 5.36) * 100) / 100);
});

test("AI replies never give a self-start dose for prescription medicines", () => {
  const assessment = applyMedicineSafety({
    triage: "self_care",
    medicines: [
      { name: "Paracetamol", dose: "500 mg", requiresPrescription: false },
      { name: "Azithromycin", dose: "500 mg once a day", howToTake: "after food", duration: "3 days", requiresPrescription: true },
    ],
  });
  assert.equal(assessment.medicines[0].dose, "500 mg");
  assert.equal(assessment.medicines[1].dose, "Doctor tay karenge");
  assert.equal(assessment.medicines[1].duration, "");
  assert.equal(assessment.triage, "see_doctor_soon");
  assert.match(assessment.disclaimer, /doctor/i);
});

test("refresh tokens rotate, catch reuse, and end on sign-out or password change", { skip }, async () => {
  const { refreshToken, account } = await newPatient();
  assert.match(refreshToken, /^[a-f0-9]{96}$/);

  const first = await request("POST", "/auth/refresh", { refreshToken });
  assert.equal(first.status, 200);
  assert.ok(first.body.token && first.body.refreshToken && first.body.refreshToken !== refreshToken);
  assert.equal((await request("GET", "/auth/me", undefined, first.body.token)).status, 200);

  // Sending the old token again right away (another tab) is not treated as theft…
  assert.equal((await request("POST", "/auth/refresh", { refreshToken })).status, 409);
  // …but long after it was replaced, it is: the whole session ends.
  await RefreshToken.updateMany({ replacedAt: { $ne: null } }, { $set: { replacedAt: new Date(Date.now() - 5 * 60 * 1000) } });
  assert.equal((await request("POST", "/auth/refresh", { refreshToken })).status, 401);
  assert.equal((await request("POST", "/auth/refresh", { refreshToken: first.body.refreshToken })).status, 401, "the newer token died too");

  // Sign-out ends only that device.
  const phone = await request("POST", "/auth/login", { email: account.email, password: account.password });
  const laptop = await request("POST", "/auth/login", { email: account.email, password: account.password });
  assert.equal((await request("POST", "/auth/logout", { refreshToken: phone.body.refreshToken })).status, 200);
  assert.equal((await request("POST", "/auth/refresh", { refreshToken: phone.body.refreshToken })).status, 401);
  const stillIn = await request("POST", "/auth/refresh", { refreshToken: laptop.body.refreshToken });
  assert.equal(stillIn.status, 200);

  // A password change ends every other session and hands back a fresh one.
  const changed = await request("PATCH", "/auth/password", { currentPassword: account.password, newPassword: "new-password-1" }, stillIn.body.token);
  assert.equal(changed.status, 200);
  assert.equal((await request("POST", "/auth/refresh", { refreshToken: stillIn.body.refreshToken })).status, 401);
  assert.equal((await request("POST", "/auth/refresh", { refreshToken: changed.body.refreshToken })).status, 200);

  // "Sign out everywhere".
  const again = await request("POST", "/auth/login", { email: account.email, password: "new-password-1" });
  assert.equal((await request("POST", "/auth/logout-all", undefined, again.body.token)).status, 200);
  assert.equal((await request("GET", "/auth/me", undefined, again.body.token)).status, 401);
  assert.equal((await request("POST", "/auth/refresh", { refreshToken: again.body.refreshToken })).status, 401);
  assert.equal((await request("POST", "/auth/refresh", { refreshToken: "not-a-token" })).status, 401);
});

test("admin sign-in needs a code emailed to the admin when the second step is on", { skip }, async () => {
  await User.create({
    fullName: "OTP Admin", email: "otp-admin@example.com", mobile: "9000012345", password: "admin-password", role: "admin",
    adminCodeHash: await hashAdminCode(adminCode),
  });
  process.env.ADMIN_LOGIN_OTP = "on";
  try {
    const first = await request("POST", "/auth/admin/login", { email: "otp-admin@example.com", password: "admin-password", accessCode: adminCode });
    assert.equal(first.status, 200);
    assert.equal(first.body.otpRequired, true);
    assert.equal(first.body.token, undefined, "no session before the code");

    // The real code was emailed; put a known one in its place.
    const admin = await User.findOne({ email: "otp-admin@example.com" });
    const codeHash = (code) => createHmac("sha256", process.env.JWT_SECRET).update(`admin_login:${admin._id}:${code}`).digest("hex");
    await OtpCode.updateOne({ channel: "admin_login", target: String(admin._id) }, { $set: { codeHash: codeHash("123456") } });

    assert.equal((await request("POST", "/auth/admin/login/verify", { challenge: first.body.challenge, code: "000000" })).status, 401);
    assert.equal((await request("POST", "/auth/admin/login/verify", { challenge: "forged", code: "123456" })).status, 401);
    const verified = await request("POST", "/auth/admin/login/verify", { challenge: first.body.challenge, code: "123456" });
    assert.equal(verified.status, 200);
    assert.ok(verified.body.token && verified.body.refreshToken);
    assert.equal((await request("GET", "/admin/overview", undefined, verified.body.token)).status, 200);
    assert.equal((await request("POST", "/auth/admin/login/verify", { challenge: first.body.challenge, code: "123456" })).status, 401, "a code works once");
  } finally {
    delete process.env.ADMIN_LOGIN_OTP;
  }
});

test("partners are approved only after uploading a licence, which admins can open", { skip }, async () => {
  const admin = await makeAdmin("licence-admin@example.com");
  const doctor = await request("POST", "/auth/register", {
    fullName: "Dr. Licence", email: "dr-licence@example.com", mobile: "9870011111", password: "doctor-password", role: "doctor",
    profile: { registrationNumber: "UPMC-777", specialization: "General Physician", qualification: "MBBS", experience: 5, consultationFee: 300 },
  });
  assert.equal(doctor.status, 201);
  const profile = await DoctorProfile.findOne({ user: doctor.body.user._id });

  process.env.REQUIRE_LICENSE_DOCUMENTS = "true";
  try {
    const blocked = await request("PATCH", `/admin/doctors/${profile._id}/listing`, { isListed: true }, admin);
    assert.equal(blocked.status, 422);
    assert.match(blocked.body.message, /licence/i);

    const mine = await request("GET", "/auth/me/license", undefined, doctor.body.token);
    assert.equal(mine.body.license, null);
    assert.match(mine.body.label, /registration/i);
    assert.equal((await request("POST", "/auth/me/license", { data: Buffer.from("MZ not a document").toString("base64") }, doctor.body.token)).status, 415);
    const uploaded = await request("POST", "/auth/me/license", { fileName: "council.png", data: pngData }, doctor.body.token);
    assert.equal(uploaded.status, 201);

    const patient = await newPatient();
    assert.equal((await request("POST", "/auth/me/license", { data: pngData }, patient.token)).status, 403, "patients have no licence");

    const listed = await request("GET", "/admin/doctors?status=pending", undefined, admin);
    assert.equal(listed.body.doctors.find((item) => String(item._id) === String(profile._id)).license.fileName, "council.png");
    const file = await fetch(`${baseUrl}/admin/users/${doctor.body.user._id}/license/file`, { headers: { Authorization: `Bearer ${admin}` } });
    assert.equal(file.status, 200);
    assert.ok(Buffer.from(await file.arrayBuffer()).equals(png));
    assert.equal((await request("PATCH", `/admin/doctors/${profile._id}/listing`, { isListed: true }, admin)).status, 200);

    const logs = await request("GET", `/admin/access-logs?subject=${doctor.body.user._id}`, undefined, admin);
    assert.equal(logs.body.entries[0].action, "license.view");
  } finally {
    delete process.env.REQUIRE_LICENSE_DOCUMENTS;
  }
});

test("a prescription expires and can be used for a limited number of orders", { skip }, async () => {
  const { token } = await newPatient();
  const upload = await request("POST", "/prescriptions", { fileName: "rx.png", data: pngData }, token);
  assert.equal(upload.status, 201);
  assert.ok(new Date(upload.body.prescription.validUntil) > new Date(Date.now() + 170 * 86_400_000));
  const prescriptionId = upload.body.prescription._id;
  const order = () => request("POST", "/orders", { items: [{ medicineId: rxMedicine._id, quantity: 1 }], delivery, prescriptionId }, token);

  const placed = [];
  for (let index = 0; index < 3; index += 1) {
    const result = await order();
    assert.equal(result.status, 201);
    placed.push(result.body.order._id);
  }
  const used = await order();
  assert.equal(used.status, 422);
  assert.match(used.body.message, /most orders/);

  // Cancelling an order gives that use back.
  assert.equal((await request("PATCH", `/orders/${placed[0]}/cancel`, undefined, token)).status, 200);
  assert.equal((await order()).status, 201);

  const list = await request("GET", "/prescriptions", undefined, token);
  assert.equal(list.body.prescriptions[0].usable, false);

  const fresh = await request("POST", "/prescriptions", { fileName: "old.png", data: pngData }, token);
  await Prescription.updateOne({ _id: fresh.body.prescription._id }, { $set: { validUntil: new Date(Date.now() - 1000) } });
  const expired = await request("POST", "/orders", { items: [{ medicineId: rxMedicine._id, quantity: 1 }], delivery, prescriptionId: fresh.body.prescription._id }, token);
  assert.equal(expired.status, 422);
  assert.match(expired.body.message, /expired/);
});

test("patients report a problem with a delivered order and an admin refunds it", { skip }, async () => {
  const admin = await makeAdmin("issue-admin@example.com");
  const { token } = await newPatient();
  const placed = await request("POST", "/orders", { items: [{ medicineId: medicine._id, quantity: 1 }], delivery }, token);
  assert.equal(placed.status, 201);
  assert.equal(placed.body.order.items[0].gstRate, 12);
  const orderId = placed.body.order._id;
  const report = (body) => request("POST", `/orders/${orderId}/issue`, body, token);

  assert.equal((await report({ type: "damaged", details: "The strip was crushed and wet." })).status, 409, "only after delivery");
  await Order.updateOne({ _id: orderId }, { $set: { status: "delivered", deliveredAt: new Date() } });
  assert.equal((await report({ type: "nonsense", details: "The strip was crushed and wet." })).status, 400);
  assert.equal((await report({ type: "damaged", details: "bad" })).status, 400);
  const reported = await report({ type: "damaged", details: "The strip was crushed and wet." });
  assert.equal(reported.status, 201);
  assert.equal(reported.body.issue.status, "open");
  assert.equal((await report({ type: "other", details: "Reporting the same order twice." })).status, 409);

  const open = await request("GET", "/admin/order-issues?status=open", undefined, admin);
  assert.ok(open.body.orders.some((order) => String(order._id) === String(orderId)));
  assert.equal((await request("PATCH", `/admin/order-issues/${orderId}`, { action: "refund", amount: 99999 }, admin)).status, 400);
  const refunded = await request("PATCH", `/admin/order-issues/${orderId}`, { action: "refund", amount: 50, note: "Sorry about that." }, admin);
  assert.equal(refunded.status, 200);
  assert.equal(refunded.body.issue.status, "refunded");
  assert.equal(refunded.body.issue.refundMethod, "manual", "cash orders are paid back by support");
  assert.equal(refunded.body.issue.refundAmount, 50);
  assert.equal((await request("PATCH", `/admin/order-issues/${orderId}`, { action: "reject", note: "Again" }, admin)).status, 409);

  const receipt = await fetch(`${baseUrl}/orders/${orderId}/receipt`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(receipt.status, 200);
});

test("patients see who opened their data", { skip }, async () => {
  const admin = await makeAdmin("log-admin@example.com");
  const { token } = await newPatient();
  const upload = await request("POST", "/prescriptions", { fileName: "rx.png", data: pngData }, token);
  const prescriptionId = upload.body.prescription._id;
  // Opening your own file is not logged.
  await fetch(`${baseUrl}/prescriptions/${prescriptionId}/file`, { headers: { Authorization: `Bearer ${token}` } });
  const adminView = await fetch(`${baseUrl}/prescriptions/${prescriptionId}/file`, { headers: { Authorization: `Bearer ${admin}` } });
  assert.equal(adminView.status, 200);
  await new Promise((resolve) => setTimeout(resolve, 200));
  const log = await request("GET", "/health-records/access-log", undefined, token);
  assert.equal(log.status, 200);
  assert.equal(log.body.count, 1);
  assert.equal(log.body.entries[0].action, "prescription.view");
  assert.equal(log.body.entries[0].by.role, "admin");
});

test("patients can delete their account once nothing is in progress", { skip }, async () => {
  const { token, user, account } = await newPatient();
  const record = await request("POST", "/health-records/records", { title: "Blood report", category: "lab_report", fileName: "r.png", data: pngData }, token);
  assert.equal(record.status, 201, JSON.stringify(record.body));
  const member = await request("POST", "/family", { fullName: "Mother Name", relation: "mother", dateOfBirth: "1965-01-01", gender: "female" }, token);
  assert.equal(member.status, 201, JSON.stringify(member.body));
  const placed = await request("POST", "/orders", { items: [{ medicineId: medicine._id, quantity: 1 }], delivery }, token);

  const check = await request("GET", "/auth/me/deletion-check", undefined, token);
  assert.equal(check.body.canDelete, false);
  assert.equal((await request("DELETE", "/auth/me", { password: account.password, confirm: "DELETE" }, token)).status, 409);
  await request("PATCH", `/orders/${placed.body.order._id}/cancel`, undefined, token);

  assert.equal((await request("DELETE", "/auth/me", { password: account.password }, token)).status, 400, "must type DELETE");
  assert.equal((await request("DELETE", "/auth/me", { password: "wrong-password", confirm: "DELETE" }, token)).status, 401);
  const deleted = await request("DELETE", "/auth/me", { password: account.password, confirm: "DELETE" }, token);
  assert.equal(deleted.status, 200);

  assert.equal((await request("GET", "/auth/me", undefined, token)).status, 401, "signed out everywhere");
  assert.equal((await request("POST", "/auth/login", { email: account.email, password: account.password })).status, 401);
  const stored = await User.findById(user._id);
  assert.equal(stored.fullName, "Deleted user");
  assert.notEqual(stored.email, account.email);
  assert.equal(await mongoose.connection.db.collection("medicalrecords").countDocuments({ patient: stored._id }), 0);
  assert.equal(await mongoose.connection.db.collection("familymembers").countDocuments({ owner: stored._id }), 0);
  const keptOrder = await Order.findById(placed.body.order._id);
  assert.equal(keptOrder.patientName, "Deleted user", "invoices stay, without the name");

  // The email and mobile can be used again.
  const again = await request("POST", "/auth/register", account);
  assert.equal(again.status, 201);
});
