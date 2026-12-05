// Reviews, family members, health records, reminders, earnings and live updates,
// against a real MongoDB. Runs only when TEST_MONGODB_URI is set (see integration.test.js).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import mongoose from "mongoose";
import { io as connectSocket } from "socket.io-client";
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import Medicine from "../models/Medicine.js";
import Notification from "../models/Notification.js";
import Order from "../models/Order.js";
import Pharmacy from "../models/Pharmacy.js";
import ServiceArea from "../models/ServiceArea.js";
import User from "../models/User.js";
import { sendAppointmentReminders } from "../utils/reminders.js";
import { closeRealtime, initRealtime } from "../utils/realtime.js";

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";
const PASSWORD = "feature-password";

let server;
let baseUrl;
let ids = {};
let tokens = {};

const request = async (method, path, body, token) => {
  if (path === "/auth/register" && body && body.acceptedTerms === undefined) body = { ...body, acceptedTerms: true };
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
};
// Notifications are sent in the background; wait briefly for one to appear.
const eventually = async (find, timeoutMs = 3000) => {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const found = await find();
    if (found || Date.now() > end) return found;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};
const login = async (email) => (await request("POST", "/auth/login", { email, password: PASSWORD })).body.token;

before(async () => {
  if (skip) return;
  Object.assign(process.env, {
    JWT_SECRET: process.env.JWT_SECRET || "integration-test-secret-with-at-least-32-chars",
    NODE_ENV: "test",
    AUTH_RATE_LIMIT: "1000",
    API_RATE_LIMIT: "100000",
    SIGNUP_VERIFICATION: "off",
    DOCTOR_COMMISSION_PERCENT: "10",
    STORE_COMMISSION_PERCENT: "8",
    RIDER_PAY_PER_DELIVERY: "30",
  });
  delete process.env.RAZORPAY_KEY_ID;
  await mongoose.connect(baseUri, { dbName: `healthsathi_features_${Date.now()}` });
  const { default: app } = await import("../app.js");
  server = http.createServer(app);
  initRealtime(server, { origins: ["http://localhost:5173"] });
  await new Promise((resolve) => server.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  await ServiceArea.create({ areaId: "gkp", name: "Gorakhpur", latitude: 26.76, longitude: 83.37, radiusKm: 15 });
  const register = (email, mobile, fullName) => request("POST", "/auth/register", {
    fullName, email, mobile, password: PASSWORD, role: "patient",
    profile: { address: "12 Test Street", city: "Gorakhpur", state: "UP", pincode: "273001", dateOfBirth: "1990-01-01", gender: "male" },
  });
  tokens.patient = (await register("feat-patient@example.com", "9111100001", "Ravi Kumar")).body.token;
  tokens.other = (await register("feat-other@example.com", "9111100002", "Other Patient")).body.token;
  ids.patient = (await User.findOne({ email: "feat-patient@example.com" }))._id;

  const doctorUser = await User.create({ fullName: "Dr. Feature", email: "feat-doctor@example.com", mobile: "9111100003", password: PASSWORD, role: "doctor" });
  const doctor = await DoctorProfile.create({
    user: doctorUser._id, name: "Dr. Feature", registrationNumber: "FEAT-1", specialization: "General", qualification: "MBBS",
    experience: 6, consultationFee: 500, isListed: true,
    availability: { slotMinutes: 30, weekly: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: "00:00", end: "23:30" })) },
  });
  ids.doctorUser = doctorUser._id;
  ids.doctor = doctor._id;
  tokens.doctor = await login("feat-doctor@example.com");

  const owner = await User.create({ fullName: "Store Owner", email: "feat-store@example.com", mobile: "9111100004", password: PASSWORD, role: "medical_store" });
  const pharmacy = await Pharmacy.create({ name: "Feature Pharmacy", address: "Golghar", latitude: 26.765, longitude: 83.372, owner: owner._id });
  const medicine = await Medicine.create({ name: "Cetirizine 10", brand: "Okacet", category: "Allergy", price: 25, originalPrice: 30, pharmacy: pharmacy._id, stockQuantity: 20 });
  ids.storeUser = owner._id;
  ids.pharmacy = pharmacy._id;
  ids.medicine = medicine._id;
  tokens.store = await login("feat-store@example.com");

  const rider = await User.create({ fullName: "Rider One", email: "feat-rider@example.com", mobile: "9111100005", password: PASSWORD, role: "delivery_boy" });
  await DeliveryBoyProfile.create({
    user: rider._id, address: "Rider Street", city: "Gorakhpur", state: "UP", pincode: "273001", drivingLicenseNumber: "DL-FEAT",
    vehicleType: "bike", vehicleNumber: "UP53FEAT", isApproved: true, isOnline: false,
  });
  ids.rider = rider._id;
  tokens.rider = await login("feat-rider@example.com");

  await User.create({ fullName: "Admin", email: "feat-admin@example.com", mobile: "9111100006", password: PASSWORD, role: "admin" });
  // Admins normally sign in with an access code; tests mint a token directly.
  const jwt = (await import("jsonwebtoken")).default;
  const admin = await User.findOne({ email: "feat-admin@example.com" });
  tokens.admin = jwt.sign({ sub: String(admin._id), role: "admin", v: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" });
});

after(async () => {
  if (skip) return;
  await closeRealtime();
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("family members: add, book for them, and see it on the doctor's side", { skip }, async () => {
  assert.equal((await request("POST", "/family", { fullName: "K", relation: "mother" }, tokens.patient)).status, 400);
  const added = await request("POST", "/family", {
    fullName: "Kamla Devi", relation: "mother", dateOfBirth: "1958-04-10", gender: "female", bloodGroup: "B+", allergies: "Penicillin, Sulfa",
  }, tokens.patient);
  assert.equal(added.status, 201);
  assert.deepEqual(added.body.member.allergies, ["Penicillin", "Sulfa"]);
  ids.mother = added.body.member._id;

  assert.equal((await request("GET", "/family", undefined, tokens.other)).body.count, 0, "families are private");
  const tomorrow = new Date(Date.now() + 86_400_000 + 330 * 60_000).toISOString().slice(0, 10);
  const slots = (await request("GET", `/doctors/${ids.doctor}/slots?date=${tomorrow}`)).body.slots.filter((slot) => slot.isAvailable);
  const forOthers = await request("POST", "/appointments", { doctorId: ids.doctor, scheduledAt: slots[0].startsAt, memberId: ids.mother }, tokens.other);
  assert.equal(forOthers.status, 404, "cannot book for someone else's family member");

  const booked = await request("POST", "/appointments", {
    doctorId: ids.doctor, scheduledAt: slots[0].startsAt, consultationMode: "online", memberId: ids.mother, patientNote: "Knee pain",
  }, tokens.patient);
  assert.equal(booked.status, 201);
  assert.equal(booked.body.appointment.patientName, "Kamla Devi");
  ids.motherAppointment = booked.body.appointment._id;

  const requestNote = await eventually(() => Notification.findOne({ user: ids.doctorUser, type: "appointment.requested" }).lean());
  assert.match(requestNote.title + requestNote.body, /Ravi Kumar \(for Kamla Devi\)/);
  const dashboard = await request("GET", "/doctor/appointments", undefined, tokens.doctor);
  const seen = dashboard.body.appointments.find((item) => item._id === ids.motherAppointment);
  assert.equal(seen.patientName, "Kamla Devi");
  assert.deepEqual(seen.patientHealth.allergies, ["Penicillin", "Sulfa"]);
  assert.equal(seen.patientHealth.bloodGroup, "B+");
});

test("health records: profile, reports and the doctor's view", { skip }, async () => {
  const saved = await request("PATCH", "/health-records/profile", {
    bloodGroup: "O+", heightCm: 172, weightKg: "70.5", allergies: ["Dust"], chronicConditions: "Asthma",
    emergencyContact: { name: "Sita", phone: "98765-43210", relation: "Wife" },
  }, tokens.patient);
  assert.equal(saved.status, 200);
  assert.equal(saved.body.person.bloodGroup, "O+");
  assert.equal(saved.body.person.emergencyContact.phone, "9876543210");
  assert.equal((await request("PATCH", "/health-records/profile", { bloodGroup: "Z+" }, tokens.patient)).status, 400);

  const pdf = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF").toString("base64");
  const upload = (member, title) => request("POST", "/health-records/records", { member, title, category: "lab_report", recordDate: "2026-10-01", fileName: "report.pdf", data: pdf }, tokens.patient);
  assert.equal((await upload(undefined, "")).status, 400, "a title is required");
  const mine = await upload(undefined, "CBC test");
  assert.equal(mine.status, 201);
  const mothers = await upload(ids.mother, "Knee X-ray");
  assert.equal(mothers.status, 201);

  const self = await request("GET", "/health-records", undefined, tokens.patient);
  assert.deepEqual(self.body.records.map((record) => record.title), ["CBC test"]);
  assert.deepEqual(self.body.person.chronicConditions, ["Asthma"]);
  const mother = await request("GET", `/health-records?member=${ids.mother}`, undefined, tokens.patient);
  assert.deepEqual(mother.body.records.map((record) => record.title), ["Knee X-ray"]);
  assert.equal(mother.body.consultations.length, 0, "only confirmed and completed visits are listed");

  const file = await fetch(`${baseUrl}/health-records/records/${mine.body.record._id}/file`, { headers: { Authorization: `Bearer ${tokens.patient}` } });
  assert.equal(file.headers.get("content-type"), "application/pdf");
  assert.equal((await fetch(`${baseUrl}/health-records/records/${mine.body.record._id}/file`, { headers: { Authorization: `Bearer ${tokens.other}` } })).status, 404);

  // The doctor sees the right person's details and reports once the visit is confirmed.
  const room = `/consultations/${ids.motherAppointment}`;
  assert.equal((await request("GET", `${room}/health`, undefined, tokens.doctor)).status, 409);
  await request("PATCH", `/doctor/appointments/${ids.motherAppointment}/confirm`, undefined, tokens.doctor);
  const view = await request("GET", `${room}/health`, undefined, tokens.doctor);
  assert.equal(view.body.person.fullName, "Kamla Devi");
  assert.deepEqual(view.body.records.map((record) => record.title), ["Knee X-ray"]);
  assert.equal((await request("GET", `${room}/health`, undefined, tokens.patient)).status, 403);
  const opened = await request("GET", room, undefined, tokens.doctor);
  assert.equal(opened.body.consultation.other.name, "Kamla Devi");
  assert.match(opened.body.consultation.other.subtitle, /booked by Ravi Kumar/);

  assert.equal((await request("DELETE", `/health-records/records/${mine.body.record._id}`, undefined, tokens.patient)).status, 200);
  assert.equal((await request("GET", "/health-records", undefined, tokens.patient)).body.records.length, 0);
});

test("reminders go out a day before and shortly before, once each", { skip }, async () => {
  await Appointment.updateOne({ _id: ids.motherAppointment }, { $set: { scheduledAt: new Date(Date.now() + 20 * 3_600_000) } });
  assert.equal(await sendAppointmentReminders(), 1);
  assert.equal(await sendAppointmentReminders(), 0, "never sent twice");
  const dayBefore = await Notification.findOne({ user: ids.patient, type: "appointment.reminder" }).lean();
  assert.match(dayBefore.title, /tomorrow/);
  assert.match(dayBefore.body, /for Kamla Devi/);

  await Appointment.updateOne({ _id: ids.motherAppointment }, { $set: { scheduledAt: new Date(Date.now() + 10 * 60_000) } });
  assert.equal(await sendAppointmentReminders(), 1);
  assert.equal(await Notification.countDocuments({ user: ids.doctorUser, type: "appointment.reminder" }), 1, "the doctor is reminded too");
});

test("reviews: only verified patients, one each, averaged on the doctor", { skip }, async () => {
  const target = { targetType: "doctor", target: String(ids.doctor) };
  const early = await request("PUT", "/reviews", { ...target, rating: 5 }, tokens.patient);
  assert.equal(early.status, 403, "no review before a completed consultation");

  await Appointment.updateOne({ _id: ids.motherAppointment }, { $set: { scheduledAt: new Date(Date.now() - 60_000) } });
  assert.equal((await request("PATCH", `/doctor/appointments/${ids.motherAppointment}/complete`, { note: "Rest" }, tokens.doctor)).status, 200);
  assert.equal((await request("GET", `/reviews/mine?targetType=doctor&target=${ids.doctor}`, undefined, tokens.patient)).body.canReview, true);
  assert.equal((await request("PUT", "/reviews", { ...target, rating: 6 }, tokens.patient)).status, 400);
  assert.equal((await request("PUT", "/reviews", { ...target, rating: 4, comment: "Very patient doctor" }, tokens.patient)).status, 201);
  const edited = await request("PUT", "/reviews", { ...target, rating: 5, comment: "Explained everything" }, tokens.patient);
  assert.equal(edited.status, 201);

  const list = await request("GET", `/reviews?targetType=doctor&target=${ids.doctor}`);
  assert.equal(list.body.summary.count, 1, "editing replaces the review");
  assert.equal(list.body.reviews[0].author, "Ravi K.");
  assert.equal(list.body.reviews[0].comment, "Explained everything");
  const listed = await request("GET", "/doctors?search=Feature");
  assert.equal(listed.body.doctors[0].rating, 5);
  assert.equal(listed.body.doctors[0].reviewCount, 1);

  const hidden = await request("PATCH", `/admin/reviews/${list.body.reviews[0]._id}/hidden`, { isHidden: true }, tokens.admin);
  assert.equal(hidden.status, 200);
  assert.equal((await DoctorProfile.findById(ids.doctor)).reviewCount, 0, "hidden reviews do not count");
});

test("earnings: partners see their share, admins record payouts", { skip }, async () => {
  // A delivered cash order for the store and the rider.
  const order = await Order.create({
    customer: ids.patient, pharmacy: ids.pharmacy, deliveryPartner: ids.rider,
    items: [{ medicine: ids.medicine, name: "Cetirizine 10", quantity: 4, unitPrice: 25, lineTotal: 100 }],
    subtotal: 100, delivery: { mode: "address", address: "12 Test Street" }, status: "delivered", deliveredAt: new Date(),
    paymentMethod: "cod", paymentStatus: "paid", payment: { cashCollectedAt: new Date() },
  });

  const doctor = await request("GET", "/earnings/me?period=30d", undefined, tokens.doctor);
  assert.equal(doctor.status, 200);
  assert.deepEqual(
    { count: doctor.body.summary.count, gross: doctor.body.summary.gross, commission: doctor.body.summary.commission },
    { count: 1, gross: 500, commission: 50 },
  );
  assert.equal(doctor.body.balance.due, -50, "a fee paid directly leaves only the commission to settle");

  const store = await request("GET", "/earnings/me", undefined, tokens.store);
  assert.equal(store.body.summary.net, 92);
  assert.equal(store.body.balance.due, 92);
  const rider = await request("GET", "/earnings/me?period=7d", undefined, tokens.rider);
  assert.equal(rider.body.summary.net, 30);
  assert.equal(rider.body.summary.cashToHandOver, 100);
  assert.equal((await request("GET", "/earnings/me", undefined, tokens.patient)).status, 403);

  const platform = await request("GET", "/admin/earnings?period=all", undefined, tokens.admin);
  assert.equal(platform.body.platformNet, 50 + 8 - 30);
  assert.ok(platform.body.partners.some((partner) => String(partner.user._id) === String(ids.storeUser) && partner.due === 92));

  assert.equal((await request("POST", "/admin/payouts", { userId: ids.storeUser, amount: 0 }, tokens.admin)).status, 400);
  const paid = await request("POST", "/admin/payouts", { userId: ids.storeUser, amount: 50, reference: "UTR123" }, tokens.admin);
  assert.equal(paid.status, 201);
  const after = await request("GET", "/earnings/me", undefined, tokens.store);
  assert.equal(after.body.balance.due, 42);
  assert.equal(after.body.payouts[0].reference, "UTR123");
  assert.ok(await Notification.exists({ user: ids.storeUser, type: "payout.sent" }));

  // Pharmacy reviews need a delivered order, which the patient now has.
  const review = await request("PUT", "/reviews", { targetType: "pharmacy", target: String(ids.pharmacy), rating: 4 }, tokens.patient);
  assert.equal(review.status, 201);
  assert.equal((await Pharmacy.findById(ids.pharmacy)).reviews, 1);
  await Order.deleteOne({ _id: order._id });
});

test("live updates: notifications and consultation events reach the right sockets", { skip }, async () => {
  const origin = baseUrl.replace(/\/api$/, "");
  const connect = (token) => new Promise((resolve, reject) => {
    const socket = connectSocket(origin, { auth: { token }, transports: ["websocket"], reconnection: false });
    socket.once("connect", () => resolve(socket));
    socket.once("connect_error", reject);
  });
  await assert.rejects(connect("not-a-token"), /unauthorized/);

  const patient = await connect(tokens.patient);
  const stranger = await connect(tokens.other);
  try {
    const joined = await patient.emitWithAck("room:join", { type: "appointment", id: ids.motherAppointment });
    assert.equal(joined.ok, true);
    assert.equal((await stranger.emitWithAck("room:join", { type: "appointment", id: ids.motherAppointment })).ok, false);

    let strangerGotIt = false;
    stranger.on("consultation:message", () => { strangerGotIt = true; });
    const message = new Promise((resolve) => patient.once("consultation:message", resolve));
    const notification = new Promise((resolve) => patient.once("notification:new", resolve));
    // Follow-up chat stays open for a week after completion.
    const sent = await request("POST", `/consultations/${ids.motherAppointment}/messages`, { text: "Thank you doctor" }, tokens.doctor);
    assert.equal(sent.status, 201);
    assert.equal((await message).appointmentId, ids.motherAppointment);
    assert.match((await notification).title, /New message from Dr. Feature/);
    assert.equal(strangerGotIt, false);
  } finally {
    patient.close();
    stranger.close();
  }
});

test("patients can move a booked appointment, and doctors share a bio", { skip }, async () => {
  const bio = await request("PATCH", "/auth/me", { profile: { about: "Family physician focused on preventive care.", languages: "Hindi, English, Bhojpuri" } }, tokens.doctor);
  assert.equal(bio.status, 200);
  const profile = (await request("GET", `/doctors/${ids.doctor}`)).body.doctor;
  assert.equal(profile.about, "Family physician focused on preventive care.");
  assert.deepEqual(profile.languages, ["Hindi", "English", "Bhojpuri"]);
  assert.ok(profile.availability.weekly.length, "timings are shown on the profile");

  const day = (offset) => new Date(Date.now() + offset * 86_400_000 + 330 * 60_000).toISOString().slice(0, 10);
  const free = async (offset) => (await request("GET", `/doctors/${ids.doctor}/slots?date=${day(offset)}`)).body.slots.filter((slot) => slot.isAvailable);
  const [first] = await free(2);
  const booked = await request("POST", "/appointments", { doctorId: ids.doctor, scheduledAt: first.startsAt }, tokens.other);
  const id = booked.body.appointment._id;
  await request("PATCH", `/doctor/appointments/${id}/confirm`, undefined, tokens.doctor);

  const [target] = await free(3);
  assert.equal((await request("PATCH", `/appointments/${id}/reschedule`, { scheduledAt: target.startsAt }, tokens.patient)).status, 409, "only the patient's own booking");
  assert.equal((await request("PATCH", `/appointments/${id}/reschedule`, { scheduledAt: "2020-01-01T00:00:00Z" }, tokens.other)).status, 400);
  const moved = await request("PATCH", `/appointments/${id}/reschedule`, { scheduledAt: target.startsAt }, tokens.other);
  assert.equal(moved.status, 200);
  assert.equal(moved.body.appointment.status, "requested", "the doctor confirms the new time");
  assert.equal(new Date(moved.body.appointment.scheduledAt).toISOString(), target.startsAt);
  assert.ok((await free(2)).some((slot) => slot.startsAt === first.startsAt), "the old slot is free again");

  const [again] = await free(4);
  assert.equal((await request("PATCH", `/appointments/${id}/reschedule`, { scheduledAt: again.startsAt }, tokens.other)).status, 200);
  const [third] = await free(5);
  assert.equal((await request("PATCH", `/appointments/${id}/reschedule`, { scheduledAt: third.startsAt }, tokens.other)).status, 409, "at most two moves");
});

test("contact us: anyone can write, admins reply from the inbox", { skip }, async () => {
  assert.equal((await request("POST", "/contact", { name: "A", email: "x@y.in", message: "Hello there friends" })).status, 400);
  assert.equal((await request("POST", "/contact", { name: "Asha", email: "not-an-email", message: "Hello there friends" })).status, 400);
  const visitor = await request("POST", "/contact", { name: "Asha Visitor", email: "asha@example.com", topic: "general", message: "Do you deliver in Basti?" });
  assert.equal(visitor.status, 201);
  assert.match(visitor.body.reference, /^HS-[A-Z0-9]{6}$/);

  const member = await request("POST", "/contact", {
    name: "Ravi Kumar", email: "feat-patient@example.com", topic: "payment", relatedId: "Order 123", message: "My refund has not arrived yet.",
  }, tokens.patient);
  assert.equal(member.status, 201);
  assert.ok(await eventually(() => Notification.exists({ type: "contact.new" })), "admins are alerted");

  assert.equal((await request("GET", "/admin/messages", undefined, tokens.patient)).status, 403);
  const inbox = await request("GET", "/admin/messages?status=open", undefined, tokens.admin);
  assert.equal(inbox.body.counts.open, 2);
  const refund = inbox.body.messages.find((item) => item.reference === member.body.reference);
  assert.equal(refund.topic, "payment");

  const replied = await request("PATCH", `/admin/messages/${refund._id}`, { reply: "Your refund was processed today." }, tokens.admin);
  assert.equal(replied.status, 200);
  assert.equal(replied.body.contact.status, "resolved");
  assert.ok(await eventually(() => Notification.exists({ user: ids.patient, type: "contact.reply" })), "the signed-in sender sees the reply");

  const unreadOnly = await request("GET", "/notifications?unread=1&limit=200", undefined, tokens.patient);
  assert.ok(unreadOnly.body.notifications.every((item) => !item.readAt));
});
