import Notification from "../models/Notification.js";
import Pharmacy from "../models/Pharmacy.js";
import DoctorProfile from "../models/DoctorProfile.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import User from "../models/User.js";
import { clientUrl, renderEmail, sendEmail } from "./email.js";
import { distanceFrom } from "./geo.js";
import { emitToUsers } from "./realtime.js";
import { sendWebPush } from "./webPush.js";
import { sendMobilePush } from "./mobilePush.js";
import { orderTotal } from "./deliveryCharges.js";
import { buildOrderReceipt } from "./orderReceiptPdf.js";
import { buildPrescriptionPdf } from "./ePrescription.js";

const PICKUP_RADIUS_KM = Number(process.env.DELIVERY_PICKUP_RADIUS_KM || 10);
const shortId = (id) => String(id).slice(-6).toUpperCase();
// Accepts an id or a populated document.
const idOf = (value) => value?._id ?? value;

// Runs a notification without making the caller wait for it (emails can be slow).
export const inBackground = (promise) => {
  promise.catch((error) => console.error("Background notification failed:", error.message));
};

// Saves an in-app notification for each user, pushes it live to their open tabs and to
// browsers that allowed push alerts and, when `email` is true, also emails them.
// Never throws: a notification problem must not undo the action that caused it.
// `attachments` (files for the email, e.g. a PDF) may be a list or a function that builds it,
// so a PDF is only made when an email will really be sent.
// `emailNote` is an extra line for the email only (e.g. "the PDF is attached").
export const notify = async (userIds, { type, title, body = "", link = "", email = false, attachments, emailNote = "" }) => {
  const ids = [...new Set((Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean).map((id) => String(idOf(id))))];
  if (!ids.length) return;
  try {
    await Notification.insertMany(ids.map((user) => ({ user, type, title, body, link })));
    emitToUsers(ids, "notification:new", { type, title, body, link });
    inBackground(sendWebPush(ids, { title, body, link }));
    inBackground(sendMobilePush(ids, { title, body, link, type }));
    if (email) {
      const users = await User.find({ _id: { $in: ids }, isActive: true }).select("email fullName").lean();
      const files = typeof attachments === "function" && users.length
        ? await (async () => attachments())().catch((error) => {
          console.error(`Attachment for "${type}" failed:`, error.message);
          return undefined;
        })
        : attachments;
      await Promise.all(users.map((user) => {
        const { html, text } = renderEmail({
          heading: title,
          paragraphs: [`Hi ${user.fullName},`, body, files?.length ? emailNote : ""].filter(Boolean),
          button: link ? { label: "Open Health Saathi", url: `${clientUrl()}${link}` } : undefined,
        });
        return sendEmail({ to: user.email, subject: title, html, text, attachments: files });
      }));
    }
  } catch (error) {
    console.error(`Notification "${type}" failed:`, error.message);
  }
};

const storeOwnerOf = async (pharmacy) => (await Pharmacy.findById(idOf(pharmacy)).select("owner").lean())?.owner;
const doctorUserOf = async (doctor) => (await DoctorProfile.findById(idOf(doctor)).select("user").lean())?.user;

// ---------- Orders ----------

// A new order the pharmacy must act on (cash orders at once, online orders once paid).
export const notifyNewOrder = async (order) => {
  await notify(await storeOwnerOf(order.pharmacy), {
    type: "order.new",
    title: `New order #${shortId(order._id)} · ₹${order.subtotal}`,
    body: `${order.items.length} item${order.items.length === 1 ? "" : "s"}${order.prescription ? " · prescription to review" : ""}. Accept or reject it from Store Orders.`,
    link: "/store/orders",
    email: true,
  });
  await notify(order.customer, {
    type: "order.placed",
    title: "Order placed",
    body: order.paymentMethod === "online"
      ? `Payment of ₹${orderTotal(order)} received. The pharmacy will confirm your order shortly.`
      : `Keep ₹${orderTotal(order)} ready for cash on delivery. The pharmacy will confirm your order shortly.`,
    link: `/my-orders/${order._id}/track`,
  });
};

export const notifyOrderAccepted = async (order) => {
  await notify(order.customer, {
    type: "order.accepted",
    title: "Your order is confirmed",
    body: "The pharmacy confirmed your order. A delivery partner will pick it up soon.",
    link: `/my-orders/${order._id}/track`,
    email: true,
  });
  // Offer the job to approved, online riders close to the pharmacy.
  const pharmacy = await Pharmacy.findById(idOf(order.pharmacy)).select("name latitude longitude").lean();
  const riders = await DeliveryBoyProfile.find({ isApproved: true, isOnline: true }).select("user currentLocation").lean();
  const nearby = riders.filter((rider) => {
    const distance = distanceFrom(rider.currentLocation, pharmacy);
    return distance !== null && distance <= PICKUP_RADIUS_KM;
  });
  await notify(nearby.map((rider) => rider.user), {
    type: "delivery.available",
    title: "New delivery near you",
    body: `Pickup from ${pharmacy?.name ?? "a pharmacy"} · ₹${orderTotal(order)} order.`,
    link: "/delivery",
  });
};

export const notifyOrderRejected = async (order) => {
  await notify(order.customer, {
    type: "order.rejected",
    title: "The pharmacy could not take your order",
    body: `${order.rejectionReason || "The pharmacy rejected the order."}${order.paymentMethod === "online" ? " Your payment is being refunded." : ""}`,
    link: "/my-orders",
    email: true,
  });
};

export const notifyOrderCancelledByCustomer = async (order) => {
  await notify(await storeOwnerOf(order.pharmacy), {
    type: "order.cancelled",
    title: `Order #${shortId(order._id)} was cancelled by the customer`,
    body: "No action is needed. The stock has been released.",
    link: "/store/orders",
  });
};

export const notifyRiderAssigned = async (order, riderName) => {
  await notify(order.customer, {
    type: "order.assigned",
    title: "Delivery partner assigned",
    body: `${riderName} is heading to the pharmacy to collect your order.`,
    link: `/my-orders/${order._id}/track`,
  });
  await notify(await storeOwnerOf(order.pharmacy), {
    type: "order.assigned",
    title: `Rider coming for order #${shortId(order._id)}`,
    body: `${riderName} will pick it up shortly. Keep the parcel ready.`,
    link: "/store/orders",
  });
};

export const notifyRiderNewDelivery = async (order, riderId) => {
  await notify(riderId, {
    type: "order.assigned",
    title: `New delivery #${shortId(order._id)} assigned to you`,
    body: "Head to the pharmacy to collect the parcel. Open your dashboard for directions.",
    link: "/delivery",
  });
};

export const notifyOrderPickedUp = async (order) => {
  await notify(order.customer, {
    type: "order.picked_up",
    title: "Out for delivery",
    body: "Your medicines are on the way. Keep your 4-digit delivery code ready.",
    link: `/my-orders/${order._id}/track`,
  });
};

export const notifyOrderDelivered = async (order) => {
  await notify(order.customer, {
    type: "order.delivered",
    title: "Order delivered",
    body: "Your medicines have been delivered. Get well soon!",
    link: "/my-orders",
    email: true,
    emailNote: "Your bill (PDF receipt) is attached to this email.",
    attachments: async () => [await buildOrderReceipt(order.toObject?.() ?? order)],
  });
  await notify(await storeOwnerOf(order.pharmacy), {
    type: "order.delivered",
    title: `Order #${shortId(order._id)} delivered`,
    link: "/store/orders",
  });
};

// ---------- Appointments ----------

const formatSlot = (date) =>
  new Date(date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

export const notifyAppointmentRequested = async (appointment, patientName) => {
  await notify(await doctorUserOf(appointment.doctor), {
    type: "appointment.requested",
    title: "New appointment request",
    body: `${patientName} asked for ${formatSlot(appointment.scheduledAt)}. Confirm or decline it.`,
    link: "/doctor",
    email: true,
  });
};

export const notifyInstantRequest = async (appointment, patientName) => {
  await notify(await doctorUserOf(appointment.doctor), {
    type: "appointment.instant",
    title: `${patientName} wants to consult you now`,
    body: "Instant online consultation. Accept within 3 minutes from your dashboard.",
    link: "/doctor",
  });
};

export const notifyAppointmentUpdate = async (appointment, doctorName) => {
  const refund = appointment.paymentMethod === "online" && appointment.paymentStatus !== "unpaid" && appointment.paymentStatus !== "paid"
    ? ` Your payment of ₹${appointment.fee} is being refunded.`
    : "";
  const messages = {
    confirmed: ["Appointment confirmed", `${doctorName} confirmed your appointment on ${formatSlot(appointment.scheduledAt)}.`],
    rejected: ["Appointment declined", `${doctorName} could not take the ${formatSlot(appointment.scheduledAt)} slot. ${appointment.statusReason || ""}${refund} Please book another time.`],
    cancelled: ["Appointment cancelled", `${doctorName} cancelled your appointment on ${formatSlot(appointment.scheduledAt)}. ${appointment.statusReason || ""}${refund}`],
    completed: appointment.ePrescription?.issuedAt
      ? ["Your prescription is ready", `${doctorName} sent you a prescription. Download it or order the medicines from My Appointments.`]
      : ["Consultation completed", appointment.doctorNote ? `${doctorName} added advice for you.` : `Your visit with ${doctorName} is complete.`],
  };
  const message = messages[appointment.status];
  if (!message) return;
  await notify(appointment.patient, {
    type: `appointment.${appointment.status}`,
    title: message[0],
    body: message[1].trim(),
    link: "/my-appointments",
    email: appointment.status !== "completed" || Boolean(appointment.ePrescription?.issuedAt),
    attachments: appointment.status === "completed" && appointment.ePrescription?.issuedAt
      ? async () => [await buildPrescriptionPdf(appointment.toObject?.() ?? appointment)]
      : undefined,
    emailNote: "Your prescription (PDF) is attached to this email.",
  });
};

export const notifyAppointmentCancelledByPatient = async (appointment, patientName) => {
  await notify(await doctorUserOf(appointment.doctor), {
    type: "appointment.cancelled",
    title: "Appointment cancelled by patient",
    body: `${patientName} cancelled the ${formatSlot(appointment.scheduledAt)} appointment. The slot is open again.`,
    link: "/doctor",
  });
};

export const notifyAppointmentRescheduled = async (appointment, patientName, previousTime) => {
  await notify(await doctorUserOf(appointment.doctor), {
    type: "appointment.requested",
    title: "Appointment moved to a new time",
    body: `${patientName} moved the ${formatSlot(previousTime)} appointment to ${formatSlot(appointment.scheduledAt)}. Please confirm the new time.`,
    link: "/doctor",
    email: true,
  });
};

// ---------- Accounts ----------

const PARTNER_NAMES = {
  doctor: "doctor",
  medical_store: "medical store",
  delivery_boy: "delivery partner",
  lab_partner: "lab",
  ambulance_provider: "ambulance provider",
  home_care_provider: "home care partner",
};

// Tells every admin (in the app and by email) that a partner signed up and waits for approval.
export const notifyAdminsNewPartner = async (user) => {
  const kind = PARTNER_NAMES[user.role];
  if (!kind) return;
  const admins = await User.find({ role: "admin", isActive: true }).select("_id").lean();
  await notify(admins.map((admin) => admin._id), {
    type: "admin.partner_signup",
    title: `New ${kind} signed up: ${user.fullName}`,
    body: `${user.fullName} (${user.email}, ${user.mobile}) registered as a ${kind}. Check their licence and approve or reject the account.`,
    link: "/admin",
    email: true,
  });
};

export const notifyAccountVerified = async (userId, what) => {
  await notify(userId, {
    type: "account.verified",
    title: "Your account is verified",
    body: what,
    link: "/profile",
    email: true,
  });
};
