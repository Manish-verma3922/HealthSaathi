// Payment receipts (PDF) a patient downloads for lab tests, consultations and home care visits.
import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import HomeCareBooking from "../models/HomeCareBooking.js";
import HomeCareProviderProfile from "../models/HomeCareProviderProfile.js";
import LabBooking from "../models/LabBooking.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import { formatDate } from "../utils/orderReceiptPdf.js";
import { renderServiceReceiptPdf } from "../utils/serviceReceiptPdf.js";

const ONLINE_PAYMENT_TEXT = {
  paid: "Payment: Paid online",
  refund_pending: "Payment: Paid online, refund in progress",
  refunded: "Payment: Paid online, refunded",
  refund_failed: "Payment: Paid online, refund pending",
};
// A cash lab booking is paid when the sample is taken.
const LAB_PAID_IN_CASH = new Set(["sample_collected", "processing", "report_ready", "completed"]);

const shortId = (id) => String(id).slice(-8).toUpperCase();
const billedTo = (booking, user) => ({
  heading: "BILLED TO",
  name: booking.patientName || user.fullName,
  lines: [
    booking.patientName && booking.patientName !== user.fullName && `Booked by ${user.fullName}`,
    user.mobile && `Mobile ${user.mobile}`,
  ],
});

const sendPdf = async (res, name, receipt) => {
  const content = await renderServiceReceiptPdf(receipt);
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${name}-${receipt.number}.pdf"`,
    "Cache-Control": "private, no-store",
  });
  return res.send(content);
};

const findOwn = async (Model, id, user, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ message: "Booking identifier is invalid." });
    return null;
  }
  const booking = await Model.findOne({ _id: id, patient: user._id }).lean();
  if (!booking) res.status(404).json({ message: "Booking was not found." });
  return booking;
};

export const downloadLabReceipt = async (req, res, next) => {
  try {
    const booking = await findOwn(LabBooking, req.params.bookingId, req.user, res);
    if (!booking) return undefined;
    const paidOnline = booking.paymentMethod === "online" && booking.paymentStatus !== "unpaid";
    const paidInCash = booking.paymentMethod === "cod" && LAB_PAID_IN_CASH.has(booking.status);
    if (!paidOnline && !paidInCash) {
      return res.status(409).json({ message: "The receipt is available once the booking is paid." });
    }
    const lab = await LabPartnerProfile.findById(booking.lab).select("labName labAddress city state pincode labLicenseNumber nablNumber").lean();
    return sendPdf(res, "Lab-receipt", {
      number: shortId(booking._id),
      date: booking.createdAt,
      tagline: "Lab tests from verified labs",
      from: {
        heading: "LAB",
        name: lab?.labName ?? "Partner lab",
        lines: [
          lab && [lab.labAddress, lab.city, lab.state, lab.pincode].filter(Boolean).join(", "),
          lab?.labLicenseNumber && `Licence ${lab.labLicenseNumber}`,
          lab?.nablNumber && `NABL ${lab.nablNumber}`,
        ],
      },
      to: billedTo(booking, req.user),
      items: booking.items.map((item) => ({ name: item.name, quantity: 1, rate: item.price, amount: item.price })),
      extras: booking.collectionType === "home" ? [["Home collection", booking.collectionCharge]] : [],
      total: booking.total,
      notes: [
        paidOnline ? ONLINE_PAYMENT_TEXT[booking.paymentStatus] : "Payment: Paid in cash at sample collection",
        `${booking.collectionType === "home" ? "Sample collected at home" : "Lab visit"} on ${formatDate(booking.scheduledAt)}`,
      ],
    });
  } catch (error) {
    return next(error);
  }
};

export const downloadAppointmentReceipt = async (req, res, next) => {
  try {
    const appointment = await findOwn(Appointment, req.params.appointmentId, req.user, res);
    if (!appointment) return undefined;
    const paidOnline = appointment.paymentMethod === "online" && appointment.paymentStatus !== "unpaid";
    const paidDirectly = appointment.paymentMethod === "direct" && appointment.status === "completed";
    if (!paidOnline && !paidDirectly) {
      return res.status(409).json({
        message: appointment.paymentMethod === "direct"
          ? "The receipt is available after the consultation."
          : "The receipt is available once the consultation is paid.",
      });
    }
    const doctor = await DoctorProfile.findById(appointment.doctor).select("name qualification specialization registrationNumber clinicName clinicAddress").lean();
    const mode = appointment.consultationMode === "online" ? "Online consultation" : "Clinic consultation";
    return sendPdf(res, "Consultation-receipt", {
      number: shortId(appointment._id),
      date: appointment.createdAt,
      tagline: "Doctor consultations",
      from: {
        heading: "DOCTOR",
        name: doctor?.name ?? "Doctor",
        lines: [
          doctor && [doctor.qualification, doctor.specialization].filter(Boolean).join(", "),
          doctor?.registrationNumber && `Reg. No. ${doctor.registrationNumber}`,
          doctor?.clinicName,
          doctor?.clinicAddress,
        ],
      },
      to: billedTo(appointment, req.user),
      items: [{ name: mode, quantity: 1, rate: appointment.fee, amount: appointment.fee }],
      total: appointment.fee,
      notes: [
        paidOnline ? ONLINE_PAYMENT_TEXT[appointment.paymentStatus] : "Payment: Paid directly to the doctor",
        `Consultation on ${formatDate(appointment.scheduledAt)}`,
      ],
    });
  } catch (error) {
    return next(error);
  }
};

export const downloadHomeCareReceipt = async (req, res, next) => {
  try {
    const booking = await findOwn(HomeCareBooking, req.params.bookingId, req.user, res);
    if (!booking) return undefined;
    // Home care is paid in cash at the visit, so the receipt comes after it.
    if (booking.status !== "completed") {
      return res.status(409).json({ message: "The receipt is available after the visit." });
    }
    const provider = booking.provider
      ? await HomeCareProviderProfile.findOne({ user: booking.provider }).select("providerName qualification registrationNumber address city").lean()
      : null;
    return sendPdf(res, "Home-care-receipt", {
      number: shortId(booking._id),
      date: booking.createdAt,
      tagline: "Nursing, physiotherapy and care at home",
      from: {
        heading: "CARE PROVIDER",
        name: provider?.providerName || booking.caregiver?.name || "Health Saathi home care",
        lines: [
          provider?.qualification,
          provider?.registrationNumber && `Reg. No. ${provider.registrationNumber}`,
          provider && [provider.address, provider.city].filter(Boolean).join(", "),
        ],
      },
      to: billedTo(booking, req.user),
      items: [{ name: booking.serviceName, quantity: booking.sessions, rate: booking.unitPrice, amount: booking.total }],
      total: booking.total,
      notes: [
        "Payment: Paid in cash at the visit",
        `Visit address: ${booking.address}`,
        booking.completedAt && `Completed on ${formatDate(booking.completedAt)}`,
      ],
    });
  } catch (error) {
    return next(error);
  }
};
