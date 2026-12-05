import mongoose from "mongoose";
import FamilyMember from "../models/FamilyMember.js";
import LabBooking from "../models/LabBooking.js";
import LabOffering from "../models/LabOffering.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import { getCoordinates } from "../utils/geo.js";
import { inBackground } from "../utils/notify.js";
import { openFile } from "../utils/prescriptionFiles.js";
import { isValidCheckoutSignature } from "../utils/razorpay.js";
import {
  collectionCharge,
  isBookableSlot,
  labCheckout,
  labSlots,
  markLabBookingPaid,
  needsLabOnlinePayment,
  notifyLabOfBooking,
  notifyLabOfCancel,
  refundLabIfPaid,
  startLabPayment,
} from "../utils/labBookings.js";
import { LAB_REPORT_BUCKET } from "./labPartner.controller.js";

const PUBLIC_FIELDS = "-payment.razorpayOrderId -payment.razorpayPaymentId -payment.refundId -report.fileId";
const LAB_FIELDS = "labName labAddress city nablNumber pathologistName latitude longitude rating reviews";
const CANCELLABLE = ["payment_pending", "pending", "confirmed", "rescheduled", "collector_assigned", "sample_rejected"];
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

const listedLab = async (labId, res) => {
  if (!mongoose.isValidObjectId(labId)) {
    res.status(400).json({ message: "Lab identifier is invalid." });
    return null;
  }
  const lab = await LabPartnerProfile.findOne({ _id: labId, isListed: true });
  if (!lab) res.status(404).json({ message: "Lab was not found." });
  return lab;
};

const withReportFlag = (booking) => ({ ...booking, hasReport: Boolean(booking.report?.uploadedAt) });

export const getLabSlotsForDate = async (req, res, next) => {
  try {
    const lab = await listedLab(req.params.labId, res);
    if (!lab) return undefined;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date ?? ""))) return res.status(400).json({ message: "Choose a date." });
    return res.json({
      slots: await labSlots(lab, req.query.date),
      homeCollection: lab.homeCollection,
    });
  } catch (error) {
    return next(error);
  }
};

export const createLabBooking = async (req, res, next) => {
  try {
    const body = req.body || {};
    const lab = await listedLab(body.labId, res);
    if (!lab) return undefined;
    const testIds = Array.isArray(body.testIds) ? [...new Set(body.testIds.map(String))] : [];
    if (!testIds.length || testIds.length > 20 || !testIds.every((id) => mongoose.isValidObjectId(id))) {
      return res.status(400).json({ message: "Choose at least one test." });
    }
    if (!["home", "lab_visit"].includes(body.collectionType)) return res.status(400).json({ message: "Choose home collection or a lab visit." });

    const offerings = await LabOffering.find({ lab: lab._id, test: { $in: testIds }, isAvailable: true })
      .populate({ path: "test", select: "name isActive" })
      .lean();
    const usable = offerings.filter((offering) => offering.test?.isActive);
    if (usable.length !== testIds.length) return res.status(409).json({ message: "Some tests are not offered by this lab any more. Please choose again." });
    if (body.collectionType === "home" && usable.some((offering) => !offering.homeCollection)) {
      return res.status(400).json({ message: "Some of these tests need a lab visit." });
    }

    const scheduledAt = new Date(body.scheduledAt);
    if (!(await isBookableSlot(lab, scheduledAt))) return res.status(409).json({ message: "This slot is no longer available. Choose another time." });

    let place = {};
    let charge = 0;
    if (body.collectionType === "home") {
      const point = getCoordinates(body);
      const address = text(body.address, 500);
      if (!point || address.length < 8) return res.status(400).json({ message: "Enter your full address and pin it on the map." });
      const result = collectionCharge(lab, point);
      if (result.error) return res.status(400).json({ message: result.error });
      charge = result.charge;
      place = { ...point, address };
    }

    let member = null;
    if (body.memberId) {
      if (!mongoose.isValidObjectId(body.memberId)) return res.status(400).json({ message: "Family member is invalid." });
      member = await FamilyMember.findOne({ _id: body.memberId, owner: req.user._id }).lean();
      if (!member) return res.status(404).json({ message: "Family member was not found." });
    }

    const items = usable.map((offering) => ({ test: offering.test._id, name: offering.test.name, price: offering.price }));
    const testsTotal = items.reduce((total, item) => total + item.price, 0);
    const paymentMethod = body.paymentMethod === "online" ? "online" : "cod";
    const online = needsLabOnlinePayment(paymentMethod);
    if (paymentMethod === "online" && !online) return res.status(400).json({ message: "Online payment is not available right now. Choose pay at collection." });

    const booking = await LabBooking.create({
      patient: req.user._id,
      member: member?._id ?? null,
      patientName: member?.fullName ?? req.user.fullName,
      lab: lab._id,
      items,
      collectionType: body.collectionType,
      scheduledAt,
      ...place,
      testsTotal,
      collectionCharge: charge,
      total: testsTotal + charge,
      status: online ? "payment_pending" : "pending",
      statusHistory: [{ status: online ? "payment_pending" : "pending" }],
      patientNote: text(body.patientNote, 500),
      sharedWithDoctors: body.sharedWithDoctors === true,
      paymentMethod,
    });

    if (online) {
      await startLabPayment(booking);
      return res.status(201).json({ message: "Complete the payment to send your booking to the lab.", booking: withReportFlag(booking.toObject()), checkout: labCheckout(booking, req.user) });
    }
    inBackground(notifyLabOfBooking(booking));
    return res.status(201).json({ message: "Booking sent to the lab. You will be told when they confirm.", booking: withReportFlag(booking.toObject()) });
  } catch (error) {
    return next(error);
  }
};

export const listMyLabBookings = async (req, res, next) => {
  try {
    const bookings = await LabBooking.find({ patient: req.user._id })
      .select(PUBLIC_FIELDS)
      .populate("lab", LAB_FIELDS)
      .sort({ scheduledAt: -1 })
      .limit(100)
      .lean();
    return res.json({ count: bookings.length, bookings: bookings.map(withReportFlag) });
  } catch (error) {
    return next(error);
  }
};

const findMine = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.bookingId)) {
    res.status(400).json({ message: "Booking identifier is invalid." });
    return null;
  }
  const booking = await LabBooking.findOne({ _id: req.params.bookingId, patient: req.user._id });
  if (!booking) res.status(404).json({ message: "Booking was not found." });
  return booking;
};

export const getMyLabBooking = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) return res.status(400).json({ message: "Booking identifier is invalid." });
    const booking = await LabBooking.findOne({ _id: req.params.bookingId, patient: req.user._id })
      .select(PUBLIC_FIELDS).populate("lab", LAB_FIELDS).lean();
    if (!booking) return res.status(404).json({ message: "Booking was not found." });
    return res.json({ booking: withReportFlag(booking) });
  } catch (error) {
    return next(error);
  }
};

export const cancelMyLabBooking = async (req, res, next) => {
  try {
    const booking = await findMine(req, res);
    if (!booking) return undefined;
    if (!CANCELLABLE.includes(booking.status)) return res.status(409).json({ message: "The sample is already with the lab, so this booking cannot be cancelled." });
    const wasWaitingForPayment = booking.status === "payment_pending";
    booking.status = "cancelled";
    booking.reason = text(req.body?.reason, 300) || "Cancelled by patient";
    booking.statusHistory.push({ status: "cancelled", note: "Cancelled by patient" });
    await booking.save();
    await refundLabIfPaid(booking);
    if (!wasWaitingForPayment) inBackground(notifyLabOfCancel(booking));
    return res.json({ message: booking.paymentStatus === "unpaid" ? "Booking cancelled." : "Booking cancelled. Your payment is being refunded." });
  } catch (error) {
    return next(error);
  }
};

export const setReportSharing = async (req, res, next) => {
  try {
    const booking = await findMine(req, res);
    if (!booking) return undefined;
    if (typeof req.body?.sharedWithDoctors !== "boolean") return res.status(400).json({ message: "sharedWithDoctors must be true or false." });
    booking.sharedWithDoctors = req.body.sharedWithDoctors;
    await booking.save();
    return res.json({
      message: booking.sharedWithDoctors ? "Your doctors can see this report during consultations." : "Doctors can no longer see this report.",
      sharedWithDoctors: booking.sharedWithDoctors,
    });
  } catch (error) {
    return next(error);
  }
};

export const resumeLabPayment = async (req, res, next) => {
  try {
    const booking = await findMine(req, res);
    if (!booking) return undefined;
    if (booking.status !== "payment_pending" || !booking.payment?.razorpayOrderId || booking.payment.expiresAt < new Date()) {
      return res.status(409).json({ message: "This booking is no longer waiting for payment. Please book again." });
    }
    return res.json({ checkout: labCheckout(booking, req.user) });
  } catch (error) {
    return next(error);
  }
};

export const verifyLabPayment = async (req, res, next) => {
  try {
    const booking = await findMine(req, res);
    if (!booking) return undefined;
    const { razorpayOrderId, razorpayPaymentId, signature } = req.body || {};
    if (booking.payment?.razorpayOrderId !== razorpayOrderId || !razorpayPaymentId
      || !isValidCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature })) {
      return res.status(400).json({ message: "Payment could not be verified. If money was deducted it will be refunded automatically." });
    }
    await markLabBookingPaid(razorpayOrderId, razorpayPaymentId);
    const updated = await LabBooking.findById(booking._id).select(PUBLIC_FIELDS).lean();
    if (updated.status === "cancelled") return res.status(409).json({ message: "This booking had expired, so your payment is being refunded. Please book again." });
    return res.json({ message: "Payment received. Your booking was sent to the lab.", booking: withReportFlag(updated) });
  } catch (error) {
    return next(error);
  }
};

const streamReport = (res, booking, next) => {
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${String(booking.report.fileName).replace(/"/g, "")}"`,
    "Cache-Control": "private, no-store",
  });
  const stream = openFile(booking.report.fileId, LAB_REPORT_BUCKET);
  stream.once("error", next);
  return stream.pipe(res);
};

// The patient, or the lab that made it, can open a report.
export const downloadLabReport = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.bookingId)) return res.status(400).json({ message: "Booking identifier is invalid." });
    const booking = await LabBooking.findById(req.params.bookingId).lean();
    let allowed = Boolean(booking?.report?.fileId) && String(booking.patient) === String(req.user._id);
    if (!allowed && booking?.report?.fileId && req.user.role === "lab_partner") {
      allowed = Boolean(await LabPartnerProfile.exists({ _id: booking.lab, user: req.user._id }));
    }
    if (!allowed) return res.status(404).json({ message: "Report was not found." });
    return streamReport(res, booking, next);
  } catch (error) {
    return next(error);
  }
};

export { streamReport };
