// Emails every admin a short summary of the day once a day, at DAILY_SUMMARY_HOUR
// (India time, default 21 = 9 PM). Set DAILY_SUMMARY_HOUR=off to stop it.
import mongoose from "mongoose";
import User from "../models/User.js";
import Order from "../models/Order.js";
import Appointment from "../models/Appointment.js";
import LabBooking from "../models/LabBooking.js";
import AmbulanceBooking from "../models/AmbulanceBooking.js";
import ContactMessage from "../models/ContactMessage.js";
import DoctorProfile from "../models/DoctorProfile.js";
import MedicalStoreProfile from "../models/MedicalStoreProfile.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import AmbulanceProviderProfile from "../models/AmbulanceProviderProfile.js";
import HomeCareProviderProfile from "../models/HomeCareProviderProfile.js";
import HomeCareBooking from "../models/HomeCareBooking.js";
import { clientUrl, renderEmail, sendEmail } from "./email.js";
import { istParts } from "./istTime.js";

const ROLE_NAMES = {
  patient: "Patients",
  doctor: "Doctors",
  medical_store: "Medical stores",
  delivery_boy: "Delivery partners",
  lab_partner: "Labs",
  ambulance_provider: "Ambulance providers",
  home_care_provider: "Home care partners",
};

let lastSentDate = "";

const summaryHour = () => {
  const value = String(process.env.DAILY_SUMMARY_HOUR ?? "21").trim().toLowerCase();
  if (value === "off") return null;
  const hour = Number(value);
  return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : 21;
};

// Builds the summary for one India-time day (date = "YYYY-MM-DD").
export const buildDailySummary = async (date) => {
  const since = new Date(`${date}T00:00:00+05:30`);
  const until = new Date(since.getTime() + 24 * 60 * 60 * 1000);
  const today = { createdAt: { $gte: since, $lt: until } };
  const [signups, ordersPlaced, ordersDelivered, ordersCancelled, appointments, labBookings, ambulanceBookings, homeCareBookings, messages, pending] = await Promise.all([
    User.aggregate([{ $match: { ...today, role: { $ne: "admin" } } }, { $group: { _id: "$role", count: { $sum: 1 } } }]),
    Order.countDocuments({ ...today, status: { $ne: "payment_pending" } }),
    Order.countDocuments({ status: "delivered", deliveredAt: { $gte: since, $lt: until } }),
    Order.countDocuments({ status: "cancelled", updatedAt: { $gte: since, $lt: until } }),
    Appointment.countDocuments(today),
    LabBooking.countDocuments(today),
    AmbulanceBooking.countDocuments(today),
    HomeCareBooking.countDocuments(today),
    ContactMessage.countDocuments(today),
    Promise.all([
      DoctorProfile.countDocuments({ isListed: false, user: { $exists: true } }),
      MedicalStoreProfile.countDocuments({ isListed: false }),
      DeliveryBoyProfile.countDocuments({ isApproved: { $ne: true } }),
      LabPartnerProfile.countDocuments({ isListed: false }),
      AmbulanceProviderProfile.countDocuments({ isApproved: false }),
      HomeCareProviderProfile.countDocuments({ isApproved: false }),
    ]),
  ]);
  const byRole = Object.fromEntries(signups.map((row) => [row._id, row.count]));
  const totalSignups = signups.reduce((sum, row) => sum + row.count, 0);
  const pendingTotal = pending.reduce((sum, count) => sum + count, 0);
  const [doctors, stores, riders, labs, ambulances, homeCare] = pending;
  const signupLine = totalSignups
    ? `New sign-ups: ${totalSignups} (${Object.entries(ROLE_NAMES).filter(([role]) => byRole[role]).map(([role, name]) => `${name} ${byRole[role]}`).join(", ")})`
    : "New sign-ups: 0";
  const pendingLine = pendingTotal
    ? `Waiting for your approval: ${pendingTotal} (Doctors ${doctors}, Stores ${stores}, Delivery ${riders}, Labs ${labs}, Ambulance ${ambulances}, Home care ${homeCare})`
    : "Waiting for your approval: none";
  return {
    lines: [
      signupLine,
      `Medicine orders: ${ordersPlaced} placed, ${ordersDelivered} delivered, ${ordersCancelled} cancelled`,
      `Doctor appointments booked: ${appointments}`,
      `Lab test bookings: ${labBookings}`,
      `Ambulance requests: ${ambulanceBookings}`,
      `Home care requests: ${homeCareBookings}`,
      `Contact form messages: ${messages}`,
      pendingLine,
    ],
    pendingTotal,
  };
};

// Sends today's summary if it is time and it has not gone out yet. Safe to call every minute:
// a record in MongoDB makes sure it is sent once a day, even after a restart.
export const sendDailySummary = async (now = new Date()) => {
  const hour = summaryHour();
  if (hour === null) return false;
  const { date, time } = istParts(now);
  if (lastSentDate === date || Number(time.slice(0, 2)) < hour) return false;

  try {
    await mongoose.connection.collection("jobruns").insertOne({ _id: `daily-summary:${date}`, at: now });
  } catch (error) {
    if (error.code !== 11000) throw error;
    lastSentDate = date; // already sent today
    return false;
  }
  lastSentDate = date;

  const admins = await User.find({ role: "admin", isActive: true }).select("email").lean();
  if (!admins.length) return false;
  const { lines, pendingTotal } = await buildDailySummary(date);
  const day = new Date(`${date}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" });
  const { html, text } = renderEmail({
    heading: `Health Saathi today: ${day}`,
    paragraphs: lines,
    button: { label: pendingTotal ? "Review approvals" : "Open admin panel", url: `${clientUrl()}/admin` },
  });
  await Promise.all(admins.map((admin) => sendEmail({ to: admin.email, subject: `Daily summary: ${day}`, html, text })));
  return true;
};
