// Deleting an account (DPDP Act 2023 / Google Play "delete my account").
// Personal data is erased. Records the law asks us to keep (orders and invoices for tax,
// consultations for the doctor's medical record) stay, but no longer point to a person:
// the account itself is anonymised and can never sign in again.
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import User from "../models/User.js";
import Order from "../models/Order.js";
import Appointment from "../models/Appointment.js";
import LabBooking from "../models/LabBooking.js";
import AmbulanceBooking, { ACTIVE_STATUSES as AMBULANCE_ACTIVE } from "../models/AmbulanceBooking.js";
import AmbulanceVehicle from "../models/AmbulanceVehicle.js";
import PatientProfile from "../models/PatientProfile.js";
import FamilyMember from "../models/FamilyMember.js";
import MedicalRecord from "../models/MedicalRecord.js";
import Prescription from "../models/Prescription.js";
import Notification from "../models/Notification.js";
import PushSubscription from "../models/PushSubscription.js";
import MobilePushToken from "../models/MobilePushToken.js";
import DoctorProfile from "../models/DoctorProfile.js";
import MedicalStoreProfile from "../models/MedicalStoreProfile.js";
import Pharmacy from "../models/Pharmacy.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import AmbulanceProviderProfile from "../models/AmbulanceProviderProfile.js";
import HomeCareProviderProfile from "../models/HomeCareProviderProfile.js";
import HomeCareBooking from "../models/HomeCareBooking.js";
import LicenseDocument from "../models/LicenseDocument.js";
import BloodDonor from "../models/BloodDonor.js";
import BloodRequest from "../models/BloodRequest.js";
import RepeatOrder from "../models/RepeatOrder.js";
import CarePlanEnrollment from "../models/CarePlanEnrollment.js";
import AiChatSession from "../ai-assistant/models/AiChatSession.js";
import { riderCashFor } from "./riderCash.js";
import { revokeAllSessions } from "./sessions.js";

const ACTIVE_ORDER = ["payment_pending", "requested", "accepted", "assigned", "picked_up"];
const ACTIVE_APPOINTMENT = ["payment_pending", "requested", "confirmed"];
const FINISHED_LAB = ["completed", "sample_rejected", "rejected", "cancelled"];

const removeFiles = async (bucketName, fileIds) => {
  const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName });
  await Promise.all(fileIds.filter(Boolean).map((id) => bucket.delete(id).catch(() => {})));
};

// Reasons the account cannot be deleted yet (work still in progress, or money to settle).
export const deletionBlockers = async (user) => {
  const id = user._id;
  const blockers = [];
  if (user.role === "admin") blockers.push("Admin accounts are removed by the owner admin.");
  if (user.role === "patient") {
    const [orders, appointments, labs, ambulance] = await Promise.all([
      Order.exists({ customer: id, status: { $in: ACTIVE_ORDER } }),
      Appointment.exists({ patient: id, status: { $in: ACTIVE_APPOINTMENT }, scheduledAt: { $gt: new Date() } }),
      LabBooking.exists({ patient: id, status: { $nin: FINISHED_LAB } }),
      AmbulanceBooking.exists({ patient: id, status: { $in: AMBULANCE_ACTIVE } }),
    ]);
    if (orders) blockers.push("You have a medicine order in progress. Cancel it or wait for delivery.");
    if (appointments) blockers.push("You have an upcoming appointment. Cancel it first.");
    if (labs) blockers.push("You have a lab test booking in progress.");
    if (ambulance) blockers.push("You have an ambulance trip in progress.");
  }
  if (user.role === "doctor") {
    const doctor = await DoctorProfile.findOne({ user: id }).select("_id").lean();
    if (doctor && await Appointment.exists({ doctor: doctor._id, status: { $in: ACTIVE_APPOINTMENT }, scheduledAt: { $gt: new Date() } })) {
      blockers.push("You have upcoming appointments. Finish or cancel them first.");
    }
  }
  if (user.role === "medical_store") {
    const pharmacy = await Pharmacy.findOne({ owner: id }).select("_id").lean();
    if (pharmacy && await Order.exists({ pharmacy: pharmacy._id, status: { $in: ACTIVE_ORDER } })) {
      blockers.push("Your store has orders in progress. Complete or reject them first.");
    }
  }
  if (user.role === "delivery_boy") {
    if (await Order.exists({ deliveryPartner: id, status: { $in: ["assigned", "picked_up"] } })) {
      blockers.push("You have a delivery in progress.");
    }
    const cash = await riderCashFor(id);
    if (cash?.inHand > 0) blockers.push(`Hand over the ₹${cash.inHand} cash you collected before deleting your account.`);
  }
  if (user.role === "lab_partner") {
    const lab = await LabPartnerProfile.findOne({ user: id }).select("_id").lean();
    if (lab && await LabBooking.exists({ lab: lab._id, status: { $nin: FINISHED_LAB } })) {
      blockers.push("Your lab has bookings in progress.");
    }
  }
  if (user.role === "ambulance_provider" && await AmbulanceBooking.exists({ provider: id, status: { $in: AMBULANCE_ACTIVE } })) {
    blockers.push("One of your ambulances is on a trip.");
  }
  if (user.role === "home_care_provider" && await HomeCareBooking.exists({ provider: id, status: "assigned" })) {
    blockers.push("You have home care visits assigned to you. Complete them or ask our team to reassign them.");
  }
  return blockers;
};

export const deleteAccountData = async (userId) => {
  const id = new mongoose.Types.ObjectId(String(userId));
  const [records, prescriptions, licenses] = await Promise.all([
    MedicalRecord.find({ patient: id }).select("fileId").lean(),
    Prescription.find({ patient: id, source: "upload" }).select("fileId").lean(),
    LicenseDocument.find({ user: id }).select("fileId").lean(),
  ]);
  await Promise.all([
    removeFiles("medical_records", records.map((record) => record.fileId)),
    removeFiles("prescriptions", prescriptions.map((item) => item.fileId)),
    removeFiles("licenses", licenses.map((item) => item.fileId)),
  ]);

  const tag = id.toString();
  await Promise.all([
    MedicalRecord.deleteMany({ patient: id }),
    Prescription.deleteMany({ patient: id, source: "upload" }),
    LicenseDocument.deleteMany({ user: id }),
    PatientProfile.deleteMany({ user: id }),
    FamilyMember.deleteMany({ owner: id }),
    Notification.deleteMany({ user: id }),
    PushSubscription.deleteMany({ user: id }),
    MobilePushToken.deleteMany({ user: id }),
    AiChatSession.deleteMany({ user: id }),
    BloodDonor.deleteMany({ user: id }),
    RepeatOrder.deleteMany({ user: id }),
    BloodRequest.updateMany({ requester: id }, { $set: { status: "cancelled", patientName: "Deleted user", contactPhone: "-", note: "" } }),
    BloodRequest.updateMany({ "responses.donor": id }, { $pull: { responses: { donor: id } } }),
    CarePlanEnrollment.updateMany({ user: id, status: "requested" }, { $set: { status: "cancelled" } }),
    revokeAllSessions(id),
    // Partners disappear from every list patients see.
    DoctorProfile.updateMany({ user: id }, { $set: { isListed: false, name: "Deleted doctor", profileImage: "", about: "" } }),
    MedicalStoreProfile.updateMany({ user: id }, { $set: { isListed: false } }),
    Pharmacy.updateMany({ owner: id }, { $set: { isActive: false } }),
    DeliveryBoyProfile.updateMany({ user: id }, { $set: { isApproved: false, isOnline: false } }),
    LabPartnerProfile.updateMany({ user: id }, { $set: { isListed: false } }),
    AmbulanceProviderProfile.updateMany({ user: id }, { $set: { isApproved: false } }),
    AmbulanceVehicle.updateMany({ provider: id }, { $set: { isOnline: false } }),
    HomeCareProviderProfile.updateMany({ user: id }, { $set: { isApproved: false, isAvailable: false } }),
    // Names copied onto kept records are removed too.
    Order.updateMany({ customer: id }, { $set: { patientName: "Deleted user", "delivery.address": "Deleted" } }),
    Appointment.updateMany({ patient: id }, { $set: { patientName: "Deleted user" } }),
    LabBooking.updateMany({ patient: id }, { $set: { patientName: "Deleted user" } }),
    AmbulanceBooking.updateMany({ patient: id }, { $set: { patientName: "Deleted user" } }),
  ]);

  const user = await User.findById(id).select("+password +tokenVersion");
  user.fullName = "Deleted user";
  user.email = `deleted-${tag}@deleted.invalid`;
  user.mobile = `deleted-${tag}`;
  user.profileImage = "";
  user.referralCode = undefined;
  user.isActive = false;
  user.deletedAt = new Date();
  user.password = randomBytes(32).toString("hex"); // also bumps tokenVersion, ending every session
  await user.save();
};
