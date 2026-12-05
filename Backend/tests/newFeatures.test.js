// Medicine reminders, cheaper substitutes, Hindi search, prescription quotes, vitals, coupons,
// refer & earn, expiry tracking, clinic tokens, vaccinations, home care and health packages.
// Runs against a real MongoDB when TEST_MONGODB_URI is set (see integration.test.js).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Medicine from "../models/Medicine.js";
import Pharmacy from "../models/Pharmacy.js";
import ServiceArea from "../models/ServiceArea.js";
import User from "../models/User.js";
import Order from "../models/Order.js";
import Notification from "../models/Notification.js";
import MedicineReminder from "../models/MedicineReminder.js";
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import { hashAdminCode } from "../utils/adminCode.js";
import { expandSearch } from "../utils/searchTerms.js";
import { sendMedicineReminders } from "../utils/medicineReminders.js";
import { sendExpiryAlerts } from "../utils/expiryAlerts.js";
import { rewardReferralOnDelivery, walletBalance } from "../utils/wallet.js";
import { buildSchedule, sendVaccinationReminders } from "../utils/vaccinations.js";
import { flagReading } from "../utils/vitals.js";
import { istParts, addDays } from "../utils/istTime.js";
import RepeatOrder from "../models/RepeatOrder.js";
import { sendRepeatOrderReminders } from "../utils/repeatOrders.js";
import { expireBloodRequests } from "../controllers/blood.controller.js";
import { sweepCarePlans } from "../controllers/carePlan.controller.js";
import CarePlanEnrollment from "../models/CarePlanEnrollment.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";

let server;
let baseUrl;
let pharmacy;
let storeToken;
let adminToken;

const request = async (method, path, body, token) => {
  if (path === "/auth/register" && body && body.acceptedTerms === undefined) body = { ...body, acceptedTerms: true };
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
};

// Notifications are sent in the background; wait briefly for them.
const eventually = async (check, timeoutMs = 3000) => {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (await check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return false;
};

let counter = 0;
const newPatient = async (extra = {}) => {
  counter += 1;
  const account = {
    fullName: `Asha Patient ${counter}`, email: `nf${counter}@example.com`, mobile: `97100${String(counter).padStart(5, "0")}`,
    password: "patient-password", role: "patient",
    profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001" }, ...extra,
  };
  const registered = await request("POST", "/auth/register", account);
  assert.equal(registered.status, 201, JSON.stringify(registered.body));
  return registered.body;
};

const delivery = { mode: "address", address: "12 Test Street, Gorakhpur", latitude: 26.77, longitude: 83.38 };
const png = `data:image/png;base64,${Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("x")]).toString("base64")}`;

before(async () => {
  if (skip) return;
  process.env.JWT_SECRET ||= "integration-test-secret-with-at-least-32-chars";
  process.env.NODE_ENV = "test";
  process.env.AUTH_RATE_LIMIT = "1000";
  process.env.ADMIN_LOGIN_RATE_LIMIT = "1000";
  process.env.API_RATE_LIMIT = "100000";
  process.env.SIGNUP_VERIFICATION = "off";
  process.env.FREE_DELIVERY_ABOVE = "0";
  process.env.DELIVERY_FEE = "30";
  await mongoose.connect(baseUri, { dbName: `healthsathi_newfeatures_${Date.now()}` });
  const { default: app } = await import("../app.js");
  server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  await ServiceArea.create({ areaId: "gorakhpur", name: "Gorakhpur", latitude: 26.76, longitude: 83.37, radiusKm: 15 });

  const store = await request("POST", "/auth/register", {
    fullName: "Store Owner", email: "nf-store@example.com", mobile: "9710099999", password: "store-password", role: "medical_store",
    profile: { storeName: "Saathi Pharmacy", drugLicenseNumber: "DL-NF-1", storeAddress: "Civil Lines", city: "Gorakhpur", state: "UP", pincode: "273001" },
  });
  storeToken = store.body.token;
  pharmacy = await Pharmacy.create({ name: "Saathi Pharmacy", address: "Civil Lines", latitude: 26.76, longitude: 83.37, owner: store.body.user._id });

  await User.create({
    fullName: "NF Admin", email: "nf-admin@example.com", mobile: "9710088888", password: "admin-password", role: "admin",
    adminCodeHash: await hashAdminCode("HSA-NFAD-MINA-2345"),
  });
  adminToken = (await request("POST", "/auth/admin/login", { email: "nf-admin@example.com", password: "admin-password", accessCode: "HSA-NFAD-MINA-2345" })).body.token;
});

after(async () => {
  if (skip) return;
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("Hindi and Hinglish searches find English catalogue words", () => {
  assert.deepEqual(expandSearch("बुखार की दवा"), ["fever", "paracetamol"]);
  assert.ok(expandSearch("sir dard ki goli").includes("headache"));
  assert.ok(expandSearch("gas ki dawai").includes("antacid"));
  assert.deepEqual(expandSearch("पैरासिटामोल"), ["paracetamol"]);
});

test("vital readings are flagged in plain words", () => {
  assert.equal(flagReading({ type: "bp", systolic: 118, diastolic: 76 }), "normal");
  assert.equal(flagReading({ type: "bp", systolic: 150, diastolic: 95 }), "high");
  assert.equal(flagReading({ type: "bp", systolic: 190, diastolic: 100 }), "very_high");
  assert.equal(flagReading({ type: "sugar", value: 130, context: "fasting" }), "high");
  assert.equal(flagReading({ type: "sugar", value: 130, context: "after_meal" }), "normal");
  assert.equal(flagReading({ type: "spo2", value: 90 }), "low");
});

test("the vaccine schedule follows the child's date of birth", () => {
  const today = "2026-12-03";
  const schedule = buildSchedule("2026-10-01", [{ vaccineKey: "bcg", givenOn: new Date("2026-10-01") }], today);
  assert.equal(schedule.find((dose) => dose.key === "bcg").status, "given");
  assert.equal(schedule.find((dose) => dose.key === "opv-0").status, "overdue");
  assert.equal(schedule.find((dose) => dose.key === "dtp-1").dueDate, "2026-11-12");
  assert.equal(schedule.find((dose) => dose.key === "dtp-2").status, "due_soon");
  assert.equal(schedule.find((dose) => dose.key === "mmr-1").status, "upcoming");
});

test("medicine reminders go out at the right time and warn when pills run low", { skip }, async () => {
  const { token, user } = await newPatient();
  const now = istParts();
  const created = await request("POST", "/medicine-reminders", {
    medicineName: "Metformin 500", dose: "1 tablet", instructions: "after food",
    times: ["08:00", "20:00"], pillsLeft: 6, pillsPerDose: 1, refillAlertAt: 5,
  }, token);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal((await request("POST", "/medicine-reminders", { medicineName: "X", times: ["25:00"] }, token)).status, 400);

  // Pretend it is 08:00 India time today.
  await MedicineReminder.updateOne({ _id: created.body.reminder._id }, { $set: { lastSentSlot: "", startDate: now.date } });
  const eight = new Date(new Date(`${now.date}T08:00:00Z`).getTime() - 330 * 60_000);
  assert.equal(await sendMedicineReminders(eight), 1);
  assert.equal(await sendMedicineReminders(new Date(eight.getTime() + 60_000)), 0, "each dose is reminded once");
  const reminderNote = await Notification.findOne({ user: user._id, type: "medicine.reminder" });
  assert.match(reminderNote.title, /Metformin 500/);

  const taken = await request("POST", `/medicine-reminders/${created.body.reminder._id}/log`, { time: "08:00", status: "taken" }, token);
  assert.equal(taken.status, 200);
  assert.equal(taken.body.reminder.pillsLeft, 5);
  assert.equal(taken.body.refillAlert, true);
  assert.ok(await Notification.exists({ user: user._id, type: "medicine.refill" }));
  // Undoing gives the pill back.
  const undone = await request("POST", `/medicine-reminders/${created.body.reminder._id}/log`, { time: "08:00", status: "skipped" }, token);
  assert.equal(undone.body.reminder.pillsLeft, 6);

  const list = await request("GET", "/medicine-reminders", undefined, token);
  assert.equal(list.body.today.length, 2);
  assert.equal(list.body.today[0].status, "skipped");
  assert.equal((await request("DELETE", `/medicine-reminders/${created.body.reminder._id}`, undefined, token)).status, 200);
});

test("cheaper medicines with the same salt are offered, and Hindi search finds medicines", { skip }, async () => {
  const brand = await Medicine.create({ name: "Dolo 650", brand: "Micro Labs", category: "Fever", price: 32, originalPrice: 34, pharmacy: pharmacy._id, stockQuantity: 50, composition: "Paracetamol (650mg)" });
  const generic = await Medicine.create({ name: "Paracetamol 650 (generic)", brand: "Jan Aushadhi", category: "Fever", price: 12, originalPrice: 15, pharmacy: pharmacy._id, stockQuantity: 50, composition: "Paracetamol 650mg" });
  await Medicine.create({ name: "Calpol 500", brand: "GSK", category: "Fever", price: 10, originalPrice: 12, pharmacy: pharmacy._id, stockQuantity: 50, composition: "Paracetamol (500mg)" });
  assert.equal(brand.compositionKey, "paracetamol 650mg");

  const result = await request("GET", `/medicines/${brand._id}/alternatives`);
  assert.equal(result.status, 200);
  assert.equal(result.body.alternatives.length, 1, "only the same strength counts");
  assert.equal(result.body.alternatives[0].name, generic.name);
  assert.equal(result.body.alternatives[0].saving, 20);
  const cart = await request("POST", "/medicines/alternatives", { medicineIds: [String(brand._id), String(generic._id)] });
  assert.equal(cart.body.swaps[brand._id].name, generic.name);
  assert.equal(cart.body.swaps[generic._id], undefined);

  const hindi = await request("GET", `/medicines?search=${encodeURIComponent("बुखार की दवा")}`);
  assert.ok(hindi.body.medicines.some((item) => item.name === "Dolo 650"));
});

test("expired stock is hidden, cannot be ordered, and the store is warned", { skip }, async () => {
  const old = await Medicine.create({ name: "Old Syrup", brand: "T", category: "Cough", price: 50, originalPrice: 50, pharmacy: pharmacy._id, stockQuantity: 5, expiryDate: new Date(Date.now() - 86_400_000) });
  const soon = await Medicine.create({ name: "Soon Tablets", brand: "T", category: "Pain", price: 40, originalPrice: 40, pharmacy: pharmacy._id, stockQuantity: 5, expiryDate: new Date(Date.now() + 10 * 86_400_000) });
  const search = await request("GET", "/medicines?search=Syrup");
  assert.ok(!search.body.medicines.some((item) => item.name === "Old Syrup"));
  assert.equal((await request("GET", `/medicines/${old._id}`)).status, 404);
  const { token } = await newPatient();
  const order = await request("POST", "/orders", { items: [{ medicineId: old._id, quantity: 1 }], delivery }, token);
  assert.equal(order.status, 409);

  const sent = await sendExpiryAlerts();
  assert.ok(sent >= 2, "one alert for expired, one for expiring soon");
  assert.equal(await sendExpiryAlerts(), 0, "each stage is sent once");
  assert.equal((await Medicine.findById(soon._id)).expiryAlert, "30d");
  const inventory = await request("GET", "/store/medicines", undefined, storeToken);
  assert.ok(inventory.body.expiry.expired >= 1);
  assert.ok(inventory.body.expiry.expiringSoon >= 1);
  const updated = await request("PATCH", `/store/medicines/${old._id}`, { expiryDate: "2030-01-31", batchNumber: "B-77" }, storeToken);
  assert.equal(updated.status, 200);
  assert.equal(updated.body.medicine.batchNumber, "B-77");
});

test("a pharmacy turns a prescription photo into a quote the patient accepts", { skip }, async () => {
  const { token } = await newPatient();
  const amox = await Medicine.create({ name: "Amoxicillin 500", brand: "T", category: "Antibiotics", price: 90, originalPrice: 100, pharmacy: pharmacy._id, stockQuantity: 10, prescriptionRequired: true });
  const upload = await request("POST", "/prescriptions", { fileName: "rx.png", data: png }, token);
  const sent = await request("POST", "/rx-requests", { pharmacyId: pharmacy._id, prescriptionId: upload.body.prescription._id, note: "Please send 1 strip" }, token);
  assert.equal(sent.status, 201);
  const requestId = sent.body.request._id;

  const inbox = await request("GET", "/store/rx-requests?status=open", undefined, storeToken);
  assert.equal(inbox.body.requests[0]._id, requestId);
  const file = await fetch(`${baseUrl}/prescriptions/${upload.body.prescription._id}/file`, { headers: { Authorization: `Bearer ${storeToken}` } });
  assert.equal(file.status, 200, "the store can open the prescription it was sent");

  assert.equal((await request("POST", `/rx-requests/${requestId}/accept`, undefined, token)).status, 409, "nothing to accept yet");
  const quoted = await request("POST", `/store/rx-requests/${requestId}/quote`, { items: [{ medicineId: amox._id, quantity: 2 }], note: "Take after food" }, storeToken);
  assert.equal(quoted.status, 200);
  assert.equal(quoted.body.request.total, 180);

  const accepted = await request("POST", `/rx-requests/${requestId}/accept`, undefined, token);
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.cart[0].quantity, 2);
  const order = await request("POST", "/orders", {
    items: [{ medicineId: amox._id, quantity: 2 }], delivery, prescriptionId: accepted.body.prescriptionId,
  }, token);
  assert.equal(order.status, 201);
});

test("patients log BP and sugar, and the doctor sees them", { skip }, async () => {
  const { token } = await newPatient();
  assert.equal((await request("POST", "/vitals", { type: "bp", systolic: 80, diastolic: 120 }, token)).status, 400);
  const bp = await request("POST", "/vitals", { type: "bp", systolic: 150, diastolic: 95 }, token);
  assert.equal(bp.status, 201);
  assert.equal(bp.body.reading.flag, "high");
  assert.equal((await request("POST", "/vitals", { type: "sugar", value: 110 }, token)).status, 400, "sugar needs fasting / after meal");
  await request("POST", "/vitals", { type: "sugar", value: 110, context: "fasting" }, token);
  await request("POST", "/vitals", { type: "weight", value: 68.4 }, token);
  const list = await request("GET", "/vitals", undefined, token);
  assert.equal(list.body.count, 3);
  assert.equal(list.body.latest.sugar.flag, "watch");
  assert.equal(list.body.latest.weight.value, 68.4);
});

test("coupons and wallet money lower the order total and come back on cancel", { skip }, async () => {
  const med = await Medicine.create({ name: "Vitamin C", brand: "T", category: "Vitamins", price: 200, originalPrice: 220, pharmacy: pharmacy._id, stockQuantity: 50 });
  const created = await request("POST", "/admin/coupons", { code: "pehla50", type: "flat", value: 50, minOrder: 100, firstOrderOnly: true, description: "₹50 off your first order" }, adminToken);
  assert.equal(created.status, 201);
  assert.equal(created.body.coupon.code, "PEHLA50");
  await request("POST", "/admin/coupons", { code: "SAVE10", type: "percent", value: 10, maxDiscount: 15 }, adminToken);
  assert.equal((await request("GET", "/coupons")).body.count, 2);

  const { token, user } = await newPatient();
  assert.equal((await request("POST", "/coupons/check", { code: "PEHLA50", subtotal: 80 }, token)).status, 422, "below the minimum");
  const check = await request("POST", "/coupons/check", { code: "pehla50", subtotal: 200 }, token);
  assert.equal(check.body.discount, 50);

  const order = await request("POST", "/orders", { items: [{ medicineId: med._id, quantity: 1 }], delivery, couponCode: "PEHLA50" }, token);
  assert.equal(order.status, 201);
  assert.equal(order.body.order.discount, 50);
  assert.equal(order.body.order.total, 200 + 30 - 50);
  assert.equal((await request("POST", "/coupons/check", { code: "PEHLA50", subtotal: 200 }, token)).status, 422, "already used");
  await request("PATCH", `/orders/${order.body.order._id}/cancel`, undefined, token);
  assert.equal((await request("POST", "/coupons/check", { code: "PEHLA50", subtotal: 200 }, token)).status, 200, "cancel gives the use back");

  // Wallet: an admin-style credit, then pay part of an order with it.
  const { recordWallet } = await import("../utils/wallet.js");
  await recordWallet({ user: user._id, amount: 100, type: "admin_credit", note: "test", key: `test:${user._id}` });
  const percent = await request("POST", "/orders", { items: [{ medicineId: med._id, quantity: 1 }], delivery, couponCode: "SAVE10", useWallet: true }, token);
  assert.equal(percent.status, 201, JSON.stringify(percent.body));
  assert.equal(percent.body.order.discount, 15, "10% capped at ₹15");
  assert.equal(percent.body.order.walletUsed, 100);
  assert.equal(percent.body.order.total, 200 + 30 - 15 - 100);
  assert.equal(await walletBalance(user._id), 0);
  await request("PATCH", `/orders/${percent.body.order._id}/cancel`, undefined, token);
  assert.equal(await walletBalance(user._id), 100, "wallet money comes back");

  const listed = await request("GET", "/admin/coupons", undefined, adminToken);
  assert.ok(listed.body.coupons.find((coupon) => coupon.code === "SAVE10"));
});

test("refer & earn: both people get wallet money after the friend's first delivery", { skip }, async () => {
  const referrer = await newPatient();
  const wallet = await request("GET", "/wallet", undefined, referrer.token);
  assert.match(wallet.body.referral.code, /^[A-Z]{2,4}\d{4}$/);
  assert.equal((await request("POST", "/auth/register", {
    fullName: "Bad Code", email: "bad-code@example.com", mobile: "9710077777", password: "patient-password", role: "patient", referralCode: "ZZZZ0000",
  })).status, 400);
  const friend = await newPatient({ referralCode: wallet.body.referral.code });
  const med = await Medicine.create({ name: "ORS", brand: "T", category: "Hydration", price: 25, originalPrice: 25, pharmacy: pharmacy._id, stockQuantity: 50 });
  const order = await request("POST", "/orders", { items: [{ medicineId: med._id, quantity: 2 }], delivery }, friend.token);
  await Order.updateOne({ _id: order.body.order._id }, { $set: { status: "delivered", deliveredAt: new Date() } });
  assert.equal(await rewardReferralOnDelivery(await Order.findById(order.body.order._id)), true);
  assert.equal(await rewardReferralOnDelivery(await Order.findById(order.body.order._id)), false, "rewarded once");
  assert.equal(await walletBalance(referrer.user._id), 50);
  assert.equal(await walletBalance(friend.user._id), 50);
  const after = await request("GET", "/wallet", undefined, referrer.token);
  assert.equal(after.body.referral.friendsJoined, 1);
  assert.equal(after.body.transactions[0].type, "referral_reward");
});

test("clinic tokens: the doctor calls the next patient and patients see their place", { skip }, async () => {
  const doctorReg = await request("POST", "/auth/register", {
    fullName: "Dr. Queue", email: "dr-queue@example.com", mobile: "9710066666", password: "doctor-password", role: "doctor",
    profile: { registrationNumber: "Q-1", specialization: "General Physician", qualification: "MBBS", experience: 5, consultationFee: 300 },
  });
  const doctor = await DoctorProfile.findOne({ user: doctorReg.body.user._id });
  const first = await newPatient();
  const second = await newPatient();
  const now = new Date();
  const visit = (patient, offsetMinutes) => Appointment.create({
    patient: patient.user._id, doctor: doctor._id, scheduledAt: new Date(now.getTime() + offsetMinutes * 60_000),
    status: "confirmed", consultationMode: "in_person", fee: 300,
  });
  // Both visits must fall on today's India date.
  const today = istParts().date;
  const minutesLeft = Math.floor((new Date(`${addDays(today, 1)}T00:00:00Z`).getTime() - 330 * 60_000 - now.getTime()) / 60_000);
  const a = await visit(first, Math.max(-60, Math.min(0, minutesLeft - 2)));
  const b = await visit(second, Math.min(1, minutesLeft - 1));

  const queue = await request("GET", "/doctor/queue", undefined, doctorReg.body.token);
  assert.equal(queue.body.tokens.length, 2);
  assert.equal(queue.body.current, 0);
  let mine = await request("GET", `/appointments/${b._id}/queue`, undefined, second.token);
  assert.equal(mine.body.queue.token, 2);
  assert.equal(mine.body.queue.ahead, 1);

  const moved = await request("PATCH", "/doctor/queue", { action: "next" }, doctorReg.body.token);
  assert.equal(moved.body.current, 1);
  assert.ok(await eventually(() => Notification.exists({ user: second.user._id, type: "queue.next" })), "token 2 is told they are next");
  mine = await request("GET", `/appointments/${b._id}/queue`, undefined, second.token);
  assert.equal(mine.body.queue.ahead, 1);
  await request("PATCH", "/doctor/queue", { action: "next" }, doctorReg.body.token);
  mine = await request("GET", `/appointments/${b._id}/queue`, undefined, second.token);
  assert.equal(mine.body.queue.isYourTurn, true);
  assert.equal((await request("PATCH", "/doctor/queue", { action: "next" }, doctorReg.body.token)).body.current, 2, "cannot go past the last token");
  assert.equal((await request("GET", `/appointments/${a._id}/queue`, undefined, second.token)).status, 404);
});

test("children's vaccines: schedule, marking as given and reminders", { skip }, async () => {
  const { token, user } = await newPatient();
  const birth = addDays(istParts().date, -39); // the 6-week vaccines are due in 3 days
  const member = await request("POST", "/family", { fullName: "Baby Aarav", relation: "son", dateOfBirth: birth, gender: "male" }, token);
  assert.equal(member.status, 201, JSON.stringify(member.body));
  const memberId = member.body.member._id;
  const schedule = await request("GET", `/vaccinations?member=${memberId}`, undefined, token);
  assert.equal(schedule.body.isChild, true);
  assert.equal(schedule.body.schedule.find((dose) => dose.key === "bcg").status, "overdue");
  assert.equal(schedule.body.schedule.find((dose) => dose.key === "dtp-1").status, "due_soon");

  assert.equal((await request("PUT", `/vaccinations/bcg`, { memberId, givenOn: birth }, token)).status, 200);
  assert.equal((await request("PUT", `/vaccinations/unknown`, { memberId, givenOn: birth }, token)).status, 404);
  const again = await request("GET", `/vaccinations?member=${memberId}`, undefined, token);
  assert.equal(again.body.schedule.find((dose) => dose.key === "bcg").status, "given");

  const sent = await sendVaccinationReminders();
  assert.ok(sent >= 6, "one reminder per 6-week vaccine");
  assert.equal(await sendVaccinationReminders(), 0);
  assert.ok(await Notification.exists({ user: user._id, type: "vaccination.reminder" }));
  const self = await request("GET", "/vaccinations", undefined, token);
  assert.equal(self.body.needsDateOfBirth, true);
});

test("home nursing and physiotherapy: book, confirm and assign a caregiver", { skip }, async () => {
  assert.equal((await request("POST", "/admin/home-care/services/import-starter", {}, adminToken)).body.added, 8);
  const services = await request("GET", "/home-care/services");
  const physio = services.body.services.find((service) => service.category === "physiotherapy");
  const { token, user } = await newPatient();
  const book = (body) => request("POST", "/home-care/bookings", {
    serviceId: physio._id, sessions: 5, scheduledAt: new Date(Date.now() + 26 * 3600_000).toISOString(),
    address: "12 Test Street, Gorakhpur", latitude: 26.77, longitude: 83.38, notes: "Knee pain after surgery", ...body,
  }, token);
  assert.equal((await book({ scheduledAt: new Date(Date.now() + 30 * 60_000).toISOString() })).status, 400, "at least 2 hours ahead");
  assert.equal((await book({ latitude: 28.6, longitude: 77.2 })).status, 422, "outside service areas");
  const booked = await book({});
  assert.equal(booked.status, 201);
  assert.equal(booked.body.booking.total, physio.price * 5);
  const id = booked.body.booking._id;

  assert.equal((await request("PATCH", `/admin/home-care/bookings/${id}`, { status: "completed" }, adminToken)).status, 409);
  assert.equal((await request("PATCH", `/admin/home-care/bookings/${id}`, { status: "confirmed" }, adminToken)).status, 200);
  assert.equal((await request("PATCH", `/admin/home-care/bookings/${id}`, { status: "assigned", caregiverName: "Sunita" }, adminToken)).status, 400);
  const assigned = await request("PATCH", `/admin/home-care/bookings/${id}`, { status: "assigned", caregiverName: "Sunita (physio)", caregiverPhone: "9876500001" }, adminToken);
  assert.equal(assigned.status, 200);
  assert.ok(await eventually(() => Notification.exists({ user: user._id, type: "homecare.assigned" })));
  const mine = await request("GET", "/home-care/bookings", undefined, token);
  assert.equal(mine.body.bookings[0].caregiver.phone, "9876500001");
  assert.equal((await request("PATCH", `/home-care/bookings/${id}/cancel`, undefined, token)).status, 200);
});

test("home care partners: register, get approved, receive a visit, complete it and see earnings", { skip }, async () => {
  const signup = await request("POST", "/auth/register", {
    fullName: "Rekha Nurse", email: "nf-nurse@example.com", mobile: "9710077777", password: "nurse-password", role: "home_care_provider",
    profile: {
      providerName: "Rekha Nurse", providerType: "individual", qualification: "GNM", registrationNumber: "UPNC-1234", experience: 6,
      categories: ["nursing", "elder_care"], address: "Rapti Nagar", city: "Gorakhpur", state: "UP", pincode: "273003",
    },
  });
  assert.equal(signup.status, 201, JSON.stringify(signup.body));
  const nurseToken = signup.body.token;
  const nurseId = signup.body.user._id;
  assert.ok(await eventually(() => Notification.exists({ type: "admin.partner_signup" })));
  const me = await request("GET", "/home-care/partner/me", undefined, nurseToken);
  assert.equal(me.body.profile.isApproved, false);
  assert.deepEqual(me.body.profile.categories, ["nursing", "elder_care"]);
  assert.equal((await request("GET", "/home-care/partner/me", undefined, storeToken)).status, 403);

  const pending = await request("GET", "/admin/home-care/providers?status=pending", undefined, adminToken);
  const provider = pending.body.providers.find((item) => item.user._id === nurseId);
  assert.ok(provider);
  assert.equal((await request("GET", "/admin/overview", undefined, adminToken)).body.pending.homeCareProviders, 1);

  // Booking first, then assign it to the partner before approval: refused.
  await request("POST", "/admin/home-care/services/import-starter", {}, adminToken);
  const nursing = (await request("GET", "/home-care/services")).body.services.find((service) => service.category === "nursing");
  const { token } = await newPatient();
  const booked = await request("POST", "/home-care/bookings", {
    serviceId: nursing._id, sessions: 2, scheduledAt: new Date(Date.now() + 3 * 3600_000).toISOString(),
    address: "12 Test Street, Gorakhpur", latitude: 26.77, longitude: 83.38,
  }, token);
  assert.equal(booked.status, 201);
  const id = booked.body.booking._id;
  await request("PATCH", `/admin/home-care/bookings/${id}`, { status: "confirmed" }, adminToken);
  assert.equal((await request("PATCH", `/admin/home-care/bookings/${id}`, { status: "assigned", providerId: nurseId }, adminToken)).status, 422);

  const approved = await request("PATCH", `/admin/home-care/providers/${provider._id}/approval`, { isApproved: true }, adminToken);
  assert.equal(approved.status, 200, JSON.stringify(approved.body));
  const assigned = await request("PATCH", `/admin/home-care/bookings/${id}`, { status: "assigned", providerId: nurseId }, adminToken);
  assert.equal(assigned.status, 200, JSON.stringify(assigned.body));
  assert.equal(assigned.body.booking.caregiver.phone, "9710077777");
  assert.ok(await eventually(() => Notification.exists({ user: nurseId, type: "homecare.partner_assigned" })));

  const visits = await request("GET", "/home-care/partner/bookings", undefined, nurseToken);
  assert.equal(visits.body.bookings.length, 1);
  assert.ok(visits.body.bookings[0].patientMobile);
  // Too early to mark done (3 hours ahead).
  assert.equal((await request("PATCH", `/home-care/partner/bookings/${id}/complete`, undefined, nurseToken)).status, 409);
  await mongoose.connection.collection("homecarebookings").updateOne(
    { _id: new mongoose.Types.ObjectId(id) }, { $set: { scheduledAt: new Date(Date.now() - 60_000) } },
  );
  assert.equal((await request("PATCH", `/home-care/partner/bookings/${id}/complete`, undefined, nurseToken)).status, 200);

  const earnings = await request("GET", "/earnings/me?period=all", undefined, nurseToken);
  assert.equal(earnings.status, 200, JSON.stringify(earnings.body));
  assert.equal(earnings.body.summary.gross, nursing.price * 2);
  assert.ok(earnings.body.balance.owed <= 0, "paid directly, so the partner owes the commission");

  assert.equal((await request("PATCH", "/home-care/partner/availability", { isAvailable: false }, nurseToken)).body.profile.isAvailable, false);
});

test("health packages: the starter catalogue has eight packages", { skip }, async () => {
  const imported = await request("POST", "/admin/lab-tests/import-starter", {}, adminToken);
  assert.equal(imported.status, 200, JSON.stringify(imported.body));
  const packages = await request("GET", "/lab-tests?type=package");
  assert.equal(packages.body.tests.length, 8);
  assert.ok(packages.body.tests.some((test) => test.name === "Fever Panel"));
});

test("monthly refills: repeat a delivered order, get reminded, and reorder in one tap", { skip }, async () => {
  const { token, user } = await newPatient();
  const metformin = await Medicine.create({ name: "Metformin 500", brand: "T", category: "Diabetes", price: 30, originalPrice: 35, pharmacy: pharmacy._id, stockQuantity: 40 });
  const telma = await Medicine.create({ name: "Telmisartan 40", brand: "T", category: "BP", price: 60, originalPrice: 70, pharmacy: pharmacy._id, stockQuantity: 0 });
  const { insertedId: orderId } = await mongoose.connection.collection("orders").insertOne({
    customer: new mongoose.Types.ObjectId(user._id), pharmacy: pharmacy._id, status: "delivered", deliveredAt: new Date(Date.now() - 29 * 86_400_000),
    items: [{ medicine: metformin._id, name: metformin.name, quantity: 2, unitPrice: 30, lineTotal: 60 }, { medicine: telma._id, name: telma.name, quantity: 1, unitPrice: 60, lineTotal: 60 }],
    subtotal: 120, total: 120, paymentMethod: "cod", delivery: { mode: "address" },
  });

  assert.equal((await request("POST", "/repeat-orders", { orderId, everyDays: 7 }, token)).status, 400);
  const created = await request("POST", "/repeat-orders", { orderId, everyDays: 30 }, token);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const plan = created.body.plan;
  assert.equal(plan.items.length, 2);

  assert.ok(await sendRepeatOrderReminders() >= 1, "due within 2 days");
  assert.equal(await sendRepeatOrderReminders(), 0, "reminded once");
  assert.ok(await Notification.exists({ user: user._id, type: "medicine.repeat_due" }));

  const reorder = await request("POST", `/repeat-orders/${plan._id}/reorder`, {}, token);
  assert.equal(reorder.status, 200);
  assert.equal(reorder.body.available.length, 1);
  assert.equal(reorder.body.available[0].quantity, 2);
  assert.deepEqual(reorder.body.missing, ["Telmisartan 40"]);
  assert.equal(reorder.body.plan.nextDueOn, addDays(istParts().date, 30));

  const skipped = await request("PATCH", `/repeat-orders/${plan._id}`, { skip: true }, token);
  assert.equal(skipped.body.plan.nextDueOn, addDays(istParts().date, 60));
  const other = await newPatient();
  assert.equal((await request("POST", `/repeat-orders/${plan._id}/reorder`, {}, other.token)).status, 404);
  assert.equal((await request("DELETE", `/repeat-orders/${plan._id}`, undefined, token)).status, 200);
  assert.equal(await RepeatOrder.countDocuments({ user: user._id }), 0);
});

test("labs and home care services can be rated after the visit", { skip }, async () => {
  const { token, user } = await newPatient();
  const { insertedId: labId } = await mongoose.connection.collection("labpartnerprofiles").insertOne({ labName: "Rated Lab", rating: 0, reviews: 0 });
  const review = (body) => request("PUT", "/reviews", { targetType: "lab", target: String(labId), rating: 5, ...body }, token);
  assert.equal((await review()).status, 403, "no report yet");
  await mongoose.connection.collection("labbookings").insertOne({ patient: new mongoose.Types.ObjectId(user._id), lab: labId, status: "report_ready", items: [] });
  assert.equal((await review({ comment: "Quick report" })).status, 201);
  const lab = await mongoose.connection.collection("labpartnerprofiles").findOne({ _id: labId });
  assert.equal(lab.rating, 5);
  assert.equal(lab.reviews, 1);
  const list = await request("GET", `/reviews?targetType=lab&target=${labId}`);
  assert.equal(list.body.summary.count, 1);

  const { insertedId: serviceId } = await mongoose.connection.collection("homecareservices").insertOne({ name: "Rated nursing", slug: "rated-nursing", category: "nursing", price: 500, isActive: true });
  assert.equal((await request("PUT", "/reviews", { targetType: "home_care", target: String(serviceId), rating: 4 }, token)).status, 403);
  await mongoose.connection.collection("homecarebookings").insertOne({ patient: new mongoose.Types.ObjectId(user._id), service: serviceId, status: "completed" });
  assert.equal((await request("PUT", "/reviews", { targetType: "home_care", target: String(serviceId), rating: 4 }, token)).status, 201);
});

test("blood donors: register, get told about a nearby request, answer it and share numbers", { skip }, async () => {
  const donorA = await newPatient();
  const donorFar = await newPatient();
  const donorWrong = await newPatient();
  const family = await newPatient();
  const register = (who, body) => request("PUT", "/blood/donor", { bloodGroup: "O-", city: "Gorakhpur", latitude: 26.76, longitude: 83.37, ...body }, who.token);
  assert.equal((await register(donorA, { bloodGroup: "XY" })).status, 400);
  assert.equal((await register(donorA)).status, 200);
  await register(donorFar, { latitude: 28.6, longitude: 77.2, city: "Delhi" });
  await register(donorWrong, { bloodGroup: "AB+" });

  const count = await request("GET", "/blood/donors/count?bloodGroup=B%2B&latitude=26.77&longitude=83.38");
  assert.equal(count.body.total, 1, "only the nearby O- donor can give to B+");

  const ask = await request("POST", "/blood/requests", {
    patientName: "Ramesh", bloodGroup: "B+", units: 2, hospital: "District Hospital", city: "Gorakhpur", latitude: 26.77, longitude: 83.38,
    neededBy: new Date(Date.now() + 6 * 3600_000).toISOString(), contactPhone: "9810012345",
  }, family.token);
  assert.equal(ask.status, 201, JSON.stringify(ask.body));
  assert.equal(ask.body.request.notifiedDonors, 1);
  assert.ok(await eventually(() => Notification.exists({ user: donorA.user._id, type: "blood.request" })));
  assert.equal(await Notification.exists({ user: donorWrong.user._id, type: "blood.request" }), null);

  const nearby = await request("GET", "/blood/requests/nearby", undefined, donorA.token);
  assert.equal(nearby.body.requests.length, 1);
  assert.equal(nearby.body.requests[0].contactPhone, "", "phone hidden before answering");
  const id = ask.body.request._id;
  assert.equal((await request("POST", `/blood/requests/${id}/respond`, {}, donorWrong.token)).status, 409);
  const answered = await request("POST", `/blood/requests/${id}/respond`, {}, donorA.token);
  assert.equal(answered.status, 200);
  assert.equal(answered.body.contactPhone, "9810012345");
  assert.ok(await eventually(() => Notification.exists({ user: family.user._id, type: "blood.response" })));
  const mine = await request("GET", "/blood/requests/mine", undefined, family.token);
  assert.equal(mine.body.requests[0].responses[0].phone, donorA.user.mobile);

  assert.equal((await request("PATCH", `/blood/requests/${id}`, { status: "fulfilled" }, donorA.token)).status, 404, "only the family closes it");
  assert.equal((await request("PATCH", `/blood/requests/${id}`, { status: "fulfilled" }, family.token)).status, 200);
  assert.equal(await expireBloodRequests(), 0);
  assert.ok((await request("GET", "/admin/blood-requests", undefined, adminToken)).body.requests.length >= 1);
});

test("care plans: admin adds plans, patient enrolls, admin activates, renewal reminder", { skip }, async () => {
  assert.equal((await request("POST", "/admin/care-plans/import-starter", {}, adminToken)).body.added, 4);
  const plans = await request("GET", "/care-plans");
  const diabetes = plans.body.plans.find((plan) => plan.condition === "diabetes");
  const { token, user } = await newPatient();
  assert.equal((await request("POST", "/care-plans/enroll", { planId: diabetes._id, months: 2 }, token)).status, 400);
  const enrolled = await request("POST", "/care-plans/enroll", { planId: diabetes._id, months: 3 }, token);
  assert.equal(enrolled.status, 201);
  assert.equal(enrolled.body.enrollment.total, diabetes.monthlyPrice * 3);
  assert.equal((await request("POST", "/care-plans/enroll", { planId: diabetes._id, months: 1 }, token)).status, 409);

  const id = enrolled.body.enrollment._id;
  const active = await request("PATCH", `/admin/care-plan-enrollments/${id}`, { status: "active" }, adminToken);
  assert.equal(active.status, 200);
  assert.equal(active.body.enrollment.endsOn, addDays(istParts().date, 90));
  assert.ok(await eventually(() => Notification.exists({ user: user._id, type: "careplan.active" })));
  assert.equal((await request("PATCH", `/care-plans/mine/${id}/cancel`, undefined, token)).status, 409);

  await CarePlanEnrollment.updateOne({ _id: id }, { $set: { endsOn: addDays(istParts().date, 3) } });
  assert.equal((await sweepCarePlans()).reminded, 1);
  await CarePlanEnrollment.updateOne({ _id: id }, { $set: { endsOn: addDays(istParts().date, -1) } });
  assert.equal((await sweepCarePlans()).expired, 1);
});

test("Ayushman hospitals: admin lists them and patients find the nearest", { skip }, async () => {
  const add = (body) => request("POST", "/admin/hospitals", { type: "government", address: "Medical College Road", city: "Gorakhpur", ...body }, adminToken);
  assert.equal((await add({ name: "X" })).status, 400);
  assert.equal((await add({ name: "Far Hospital", acceptsAyushman: true, latitude: 26.9, longitude: 83.6 })).status, 201);
  assert.equal((await add({ name: "Near Hospital", acceptsAyushman: true, latitude: 26.76, longitude: 83.37, specialties: "Cardiology, Orthopaedics" })).status, 201);
  assert.equal((await add({ name: "Private Clinic", type: "private", acceptsAyushman: false })).status, 201);
  const found = await request("GET", "/hospitals?ayushman=true&latitude=26.77&longitude=83.38");
  assert.deepEqual(found.body.hospitals.map((item) => item.name), ["Near Hospital", "Far Hospital"]);
  assert.equal((await request("GET", "/hospitals?search=cardio")).body.count, 1);
});

test("ABHA: patients save their ABHA and their doctor sees it", { skip }, async () => {
  const { token } = await newPatient();
  assert.equal((await request("PUT", "/abha", { abhaNumber: "12345" }, token)).status, 400);
  assert.equal((await request("PUT", "/abha", { abhaAddress: "bad address!" }, token)).status, 400);
  const saved = await request("PUT", "/abha", { abhaNumber: "91 1234 5678 9012", abhaAddress: "Asha.Singh" }, token);
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(saved.body.abhaNumber, "91-1234-5678-9012");
  assert.equal(saved.body.abhaAddress, "asha.singh@abdm");
  assert.equal((await request("GET", "/abha", undefined, token)).body.abhaNumber, "91-1234-5678-9012");
  assert.equal((await request("PUT", "/abha", { abhaNumber: "" }, token)).body.abhaNumber, "");
  assert.equal((await request("GET", "/abha", undefined, storeToken)).status, 403);
});

test("receipts: patients download PDF receipts for lab tests, consultations and home care", { skip }, async () => {
  const { token, user } = await newPatient();
  const other = await newPatient();
  const patient = new mongoose.Types.ObjectId(user._id);
  const pdf = async (path, auth = token) => {
    const response = await fetch(`${baseUrl}${path}`, { headers: { Authorization: `Bearer ${auth}` } });
    const bytes = Buffer.from(await response.arrayBuffer());
    return { status: response.status, type: response.headers.get("content-type"), isPdf: bytes.subarray(0, 5).toString() === "%PDF-" };
  };
  const db = mongoose.connection;

  // Lab: a cash booking has a receipt once the sample is taken.
  const { insertedId: labId } = await db.collection("labpartnerprofiles").insertOne({ user: new mongoose.Types.ObjectId(), labName: "Receipt Lab", labAddress: "Civil Lines", city: "Gorakhpur", labLicenseNumber: "RL-1" });
  const lab = {
    patient, lab: labId, items: [{ name: "CBC", price: 300 }], collectionType: "home", collectionCharge: 50, testsTotal: 300, total: 350,
    scheduledAt: new Date(), paymentMethod: "cod", paymentStatus: "unpaid", status: "confirmed", createdAt: new Date(),
  };
  const { insertedId: labBooking } = await db.collection("labbookings").insertOne(lab);
  assert.equal((await pdf(`/lab-bookings/${labBooking}/receipt`)).status, 409, "not paid yet");
  await db.collection("labbookings").updateOne({ _id: labBooking }, { $set: { status: "report_ready" } });
  const labReceipt = await pdf(`/lab-bookings/${labBooking}/receipt`);
  assert.equal(labReceipt.status, 200);
  assert.equal(labReceipt.type, "application/pdf");
  assert.ok(labReceipt.isPdf);
  assert.equal((await pdf(`/lab-bookings/${labBooking}/receipt`, other.token)).status, 404, "someone else's booking");

  // Consultation: paid online gives a receipt at once; paid at the clinic, after the visit.
  const { insertedId: doctorId } = await db.collection("doctorprofiles").insertOne({ name: "Dr. Receipt", registrationNumber: "RCPT-1", specialization: "General Physician", qualification: "MBBS" });
  const visit = { patient, doctor: doctorId, scheduledAt: new Date(), consultationMode: "online", fee: 400, createdAt: new Date() };
  const { insertedId: online } = await db.collection("appointments").insertOne({ ...visit, paymentMethod: "online", paymentStatus: "paid", status: "confirmed" });
  assert.ok((await pdf(`/appointments/${online}/receipt`)).isPdf);
  const { insertedId: direct } = await db.collection("appointments").insertOne({ ...visit, scheduledAt: new Date(Date.now() + 3600_000), paymentMethod: "direct", paymentStatus: "unpaid", status: "confirmed" });
  assert.equal((await pdf(`/appointments/${direct}/receipt`)).status, 409);
  await db.collection("appointments").updateOne({ _id: direct }, { $set: { status: "completed" } });
  assert.equal((await pdf(`/appointments/${direct}/receipt`)).status, 200);

  // Home care: paid in cash at the visit, so the receipt comes after it.
  const { insertedId: care } = await db.collection("homecarebookings").insertOne({
    patient, serviceName: "Nursing visit", unitPrice: 600, sessions: 2, total: 1200, address: "12 Test Street", status: "assigned", createdAt: new Date(),
  });
  assert.equal((await pdf(`/home-care/bookings/${care}/receipt`)).status, 409);
  await db.collection("homecarebookings").updateOne({ _id: care }, { $set: { status: "completed", completedAt: new Date() } });
  assert.ok((await pdf(`/home-care/bookings/${care}/receipt`)).isPdf);
  assert.equal((await pdf("/home-care/bookings/not-an-id/receipt")).status, 400);
});
