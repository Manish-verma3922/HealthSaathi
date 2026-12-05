// What doctors, stores and delivery partners earned, the platform's commission, and
// how much Health Saathi still owes each of them after recorded payouts.
//
// - Doctor: every completed consultation earns its fee minus DOCTOR_COMMISSION_PERCENT.
//   Fees paid online are collected by Health Saathi; fees paid directly (clinic or
//   without online payment) are already with the doctor, who owes only the commission.
// - Store: every delivered order earns its subtotal minus STORE_COMMISSION_PERCENT.
//   Health Saathi collects the money (online, or cash handed over by the rider).
// - Delivery partner: RIDER_PAY_PER_DELIVERY for each delivered order.
// - Lab: every booking with a released report earns its total minus LAB_COMMISSION_PERCENT.
// - Home care partner: every completed visit earns its total minus HOME_CARE_COMMISSION_PERCENT (paid to them directly).
// - Ambulance provider: every completed trip earns its fare minus AMBULANCE_COMMISSION_PERCENT.
//   For labs and ambulances, online payments are collected by Health Saathi; cash goes to the partner.
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import DeliveryBoyProfile from "../models/DeliveryBoyProfile.js";
import Order from "../models/Order.js";
import Payout from "../models/Payout.js";
import Pharmacy from "../models/Pharmacy.js";
import User from "../models/User.js";
import LabBooking from "../models/LabBooking.js";
import LabPartnerProfile from "../models/LabPartnerProfile.js";
import AmbulanceBooking from "../models/AmbulanceBooking.js";
import AmbulanceProviderProfile from "../models/AmbulanceProviderProfile.js";
import HomeCareProviderProfile from "../models/HomeCareProviderProfile.js";
import CashDeposit from "../models/CashDeposit.js";
import HomeCareBooking from "../models/HomeCareBooking.js";
import { riderCashFor } from "./riderCash.js";

const percent = (name, fallback) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : fallback;
};

export const earningRates = () => ({
  doctorCommissionPercent: percent("DOCTOR_COMMISSION_PERCENT", 10),
  storeCommissionPercent: percent("STORE_COMMISSION_PERCENT", 8),
  riderPayPerDelivery: Math.max(0, Number(process.env.RIDER_PAY_PER_DELIVERY) || 30),
  labCommissionPercent: percent("LAB_COMMISSION_PERCENT", 10),
  ambulanceCommissionPercent: percent("AMBULANCE_COMMISSION_PERCENT", 10),
  homeCareCommissionPercent: percent("HOME_CARE_COMMISSION_PERCENT", 15),
});

const money = (value) => Math.round(value * 100) / 100;
const DAY_MS = 24 * 60 * 60 * 1000;

// "7d", "30d", "90d" or "all".
export const periodStart = (period) => {
  const days = { "7d": 7, "30d": 30, "90d": 90 }[period];
  return days ? new Date(Date.now() - days * DAY_MS) : null;
};

const within = (field, since) => (since ? { [field]: { $gte: since } } : {});

const doctorRows = async (userId, since) => {
  const doctor = await DoctorProfile.findOne({ user: userId }).select("_id").lean();
  if (!doctor) return [];
  const { doctorCommissionPercent } = earningRates();
  const appointments = await Appointment.find({ doctor: doctor._id, status: "completed", ...within("completedAt", since) })
    .select("completedAt fee paymentMethod paymentStatus patientName patient consultationMode")
    .populate("patient", "fullName")
    .sort({ completedAt: -1 })
    .lean();
  return appointments.map((item) => {
    const gross = item.fee ?? 0;
    const commission = money((gross * doctorCommissionPercent) / 100);
    const collectedBy = item.paymentMethod === "online" && item.paymentStatus === "paid" ? "platform" : "you";
    return {
      id: item._id,
      date: item.completedAt,
      label: `Consultation · ${item.patientName || item.patient?.fullName || "Patient"}`,
      detail: item.consultationMode === "online" ? "Online" : "Clinic",
      gross,
      commission,
      net: money(gross - commission),
      collectedBy,
    };
  });
};

const storeRows = async (userId, since) => {
  const pharmacy = await Pharmacy.findOne({ owner: userId }).select("_id").lean();
  if (!pharmacy) return [];
  const { storeCommissionPercent } = earningRates();
  const orders = await Order.find({ pharmacy: pharmacy._id, status: "delivered", ...within("deliveredAt", since) })
    .select("deliveredAt subtotal paymentMethod items")
    .sort({ deliveredAt: -1 })
    .lean();
  return orders.map((order) => {
    const commission = money((order.subtotal * storeCommissionPercent) / 100);
    return {
      id: order._id,
      date: order.deliveredAt,
      label: `Order #${String(order._id).slice(-6).toUpperCase()}`,
      detail: `${order.items.length} item${order.items.length === 1 ? "" : "s"} · ${order.paymentMethod === "online" ? "Paid online" : "Cash on delivery"}`,
      gross: order.subtotal,
      commission,
      net: money(order.subtotal - commission),
      collectedBy: "platform",
    };
  });
};

const riderRows = async (userId, since) => {
  const { riderPayPerDelivery } = earningRates();
  const orders = await Order.find({ deliveryPartner: userId, status: "delivered", ...within("deliveredAt", since) })
    .select("deliveredAt subtotal total paymentMethod payment.cashCollectedAt delivery.mode")
    .sort({ deliveredAt: -1 })
    .lean();
  return orders.map((order) => ({
    id: order._id,
    date: order.deliveredAt,
    label: `Delivery #${String(order._id).slice(-6).toUpperCase()}`,
    detail: order.delivery?.mode === "station" ? "Station handover" : "Home delivery",
    gross: riderPayPerDelivery,
    commission: 0,
    net: riderPayPerDelivery,
    collectedBy: "platform",
    // Cash the rider collected from the customer and must hand over.
    cashCollected: order.paymentMethod === "cod" && order.payment?.cashCollectedAt ? (order.total ?? order.subtotal) : 0,
  }));
};

const LAB_EARNED = ["report_ready", "completed"];

const labRows = async (userId, since) => {
  const lab = await LabPartnerProfile.findOne({ user: userId }).select("_id").lean();
  if (!lab) return [];
  const { labCommissionPercent } = earningRates();
  const bookings = await LabBooking.find({ lab: lab._id, status: { $in: LAB_EARNED }, ...within("report.uploadedAt", since) })
    .select("report.uploadedAt total items patientName paymentMethod paymentStatus collectionType")
    .sort({ "report.uploadedAt": -1 })
    .lean();
  return bookings.map((booking) => {
    const commission = money((booking.total * labCommissionPercent) / 100);
    return {
      id: booking._id,
      date: booking.report?.uploadedAt,
      label: `Lab tests · ${booking.patientName}`,
      detail: `${booking.items.length} test${booking.items.length === 1 ? "" : "s"} · ${booking.collectionType === "home" ? "Home collection" : "Lab visit"}`,
      gross: booking.total,
      commission,
      net: money(booking.total - commission),
      collectedBy: booking.paymentMethod === "online" && booking.paymentStatus === "paid" ? "platform" : "you",
    };
  });
};

const ambulanceRows = async (userId, since) => {
  const { ambulanceCommissionPercent } = earningRates();
  const trips = await AmbulanceBooking.find({ provider: userId, status: "completed", ...within("completedAt", since) })
    .select("completedAt fare patientName crew.vehicleNumber paymentMethod paymentStatus isEmergency")
    .sort({ completedAt: -1 })
    .lean();
  return trips.map((trip) => {
    const gross = trip.fare?.final ?? 0;
    const commission = money((gross * ambulanceCommissionPercent) / 100);
    return {
      id: trip._id,
      date: trip.completedAt,
      label: `${trip.isEmergency ? "SOS trip" : "Ambulance trip"} · ${trip.patientName}`,
      detail: `${trip.crew?.vehicleNumber ?? ""} · ${trip.paymentMethod === "online" && trip.paymentStatus === "paid" ? "Paid online" : "Cash"}`,
      gross,
      commission,
      net: money(gross - commission),
      collectedBy: trip.paymentMethod === "online" && trip.paymentStatus === "paid" ? "platform" : "you",
    };
  });
};

// Home care: the patient pays the caregiver in cash/UPI after the visit, so the partner owes the commission.
const homeCareRows = async (userId, since) => {
  const { homeCareCommissionPercent } = earningRates();
  const visits = await HomeCareBooking.find({ provider: userId, status: "completed", ...within("completedAt", since) })
    .select("completedAt updatedAt total serviceName sessions patientName")
    .sort({ completedAt: -1 })
    .lean();
  return visits.map((visit) => {
    const gross = visit.total ?? 0;
    const commission = money((gross * homeCareCommissionPercent) / 100);
    return {
      id: visit._id,
      date: visit.completedAt ?? visit.updatedAt,
      label: `Home care · ${visit.patientName || "Patient"}`,
      detail: `${visit.serviceName} × ${visit.sessions} · Paid to you`,
      gross,
      commission,
      net: money(gross - commission),
      collectedBy: "you",
    };
  });
};

const ROW_BUILDERS = {
  doctor: doctorRows,
  medical_store: storeRows,
  delivery_boy: riderRows,
  lab_partner: labRows,
  ambulance_provider: ambulanceRows,
  home_care_provider: homeCareRows,
};
export const EARNING_ROLES = Object.keys(ROW_BUILDERS);

/**
 * Earnings summary and line items for one partner.
 * `balance` is what Health Saathi still owes them over all time (negative: they owe us).
 */
export const earningsFor = async (user, period = "30d") => {
  const build = ROW_BUILDERS[user.role];
  if (!build) return null;
  const since = periodStart(period);
  const isRider = user.role === "delivery_boy";
  const [rows, allRows, payouts, cash, deposits] = await Promise.all([
    build(user._id, since),
    since ? build(user._id, null) : null,
    Payout.find({ user: user._id }).sort({ paidAt: -1 }).limit(50).lean(),
    isRider ? riderCashFor(user._id) : null,
    isRider ? CashDeposit.find({ user: user._id }).sort({ receivedAt: -1 }).limit(50).lean() : null,
  ]);
  const lifetime = allRows ?? rows;
  const sum = (list, pick) => money(list.reduce((total, row) => total + pick(row), 0));

  // Owed by the platform: net of what it collected, minus commission on what the partner collected.
  const owed = sum(lifetime, (row) => (row.collectedBy === "platform" ? row.net : -row.commission));
  const paidOut = sum(payouts, (payout) => payout.amount);
  return {
    period,
    rates: earningRates(),
    summary: {
      count: rows.length,
      gross: sum(rows, (row) => row.gross),
      commission: sum(rows, (row) => row.commission),
      net: sum(rows, (row) => row.net),
      collectedDirectly: sum(rows, (row) => (row.collectedBy === "you" ? row.gross : 0)),
      cashToHandOver: sum(rows, (row) => row.cashCollected ?? 0),
    },
    balance: { owed, paidOut, due: money(owed - paidOut) },
    rows: rows.slice(0, 100),
    payouts,
    // Delivery partners: cash collected on COD orders, handed over, and still held (all time).
    ...(isRider && { cash, deposits }),
  };
};

// Admin overview: platform income and the balance of every partner.
export const platformEarnings = async (period = "30d") => {
  const since = periodStart(period);
  const { doctorCommissionPercent, storeCommissionPercent, riderPayPerDelivery, labCommissionPercent, ambulanceCommissionPercent, homeCareCommissionPercent } = earningRates();
  const [consults, orders, deliveries, labs, trips, visits] = await Promise.all([
    Appointment.aggregate([
      { $match: { status: "completed", ...within("completedAt", since) } },
      { $group: { _id: null, gross: { $sum: { $ifNull: ["$fee", 0] } }, count: { $sum: 1 } } },
    ]),
    Order.aggregate([
      { $match: { status: "delivered", ...within("deliveredAt", since) } },
      { $group: { _id: null, gross: { $sum: "$subtotal" }, deliveryFees: { $sum: { $ifNull: ["$deliveryFee", 0] } }, discounts: { $sum: { $add: [{ $ifNull: ["$discount", 0] }, { $ifNull: ["$walletUsed", 0] }] } }, count: { $sum: 1 } } },
    ]),
    Order.countDocuments({ status: "delivered", deliveryPartner: { $ne: null }, ...within("deliveredAt", since) }),
    LabBooking.aggregate([
      { $match: { status: { $in: LAB_EARNED }, ...within("report.uploadedAt", since) } },
      { $group: { _id: null, gross: { $sum: "$total" }, count: { $sum: 1 } } },
    ]),
    AmbulanceBooking.aggregate([
      { $match: { status: "completed", ...within("completedAt", since) } },
      { $group: { _id: null, gross: { $sum: { $ifNull: ["$fare.final", 0] } }, count: { $sum: 1 } } },
    ]),
    HomeCareBooking.aggregate([
      { $match: { status: "completed", provider: { $ne: null }, ...within("completedAt", since) } },
      { $group: { _id: null, gross: { $sum: "$total" }, count: { $sum: 1 } } },
    ]),
  ]);
  const homeCareGross = visits[0]?.gross ?? 0;
  const homeCareCommission = money((homeCareGross * homeCareCommissionPercent) / 100);
  const labGross = labs[0]?.gross ?? 0;
  const tripGross = trips[0]?.gross ?? 0;
  const labCommission = money((labGross * labCommissionPercent) / 100);
  const ambulanceCommission = money((tripGross * ambulanceCommissionPercent) / 100);
  const consultGross = consults[0]?.gross ?? 0;
  const orderGross = orders[0]?.gross ?? 0;
  const doctorCommission = money((consultGross * doctorCommissionPercent) / 100);
  const storeCommission = money((orderGross * storeCommissionPercent) / 100);
  const riderCost = money(deliveries * riderPayPerDelivery);

  // Balances of everyone who has earned something.
  const [doctors, stores, riders, labPartners, ambulanceProviders, homeCarePartners] = await Promise.all([
    DoctorProfile.find({ user: { $ne: null } }).select("user").lean(),
    Pharmacy.find({ owner: { $ne: null } }).select("owner").lean(),
    DeliveryBoyProfile.find().select("user").lean(),
    LabPartnerProfile.find().select("user").lean(),
    AmbulanceProviderProfile.find().select("user").lean(),
    HomeCareProviderProfile.find().select("user").lean(),
  ]);
  const userIds = [
    ...doctors.map((d) => d.user), ...stores.map((s) => s.owner), ...riders.map((r) => r.user),
    ...labPartners.map((l) => l.user), ...ambulanceProviders.map((a) => a.user),
    ...homeCarePartners.map((h) => h.user),
  ];
  const users = await User.find({ _id: { $in: userIds } }).select("fullName email role").lean();
  const partners = [];
  for (const user of users) {
    const result = await earningsFor(user, "all");
    if (result && (result.summary.count || result.payouts.length || result.cash?.collected)) {
      partners.push({ user, count: result.summary.count, ...result.balance, cashInHand: result.cash?.inHand ?? 0 });
    }
  }
  partners.sort((first, second) => second.due - first.due);

  return {
    period,
    rates: earningRates(),
    consultations: { count: consults[0]?.count ?? 0, gross: consultGross, commission: doctorCommission },
    orders: { count: orders[0]?.count ?? 0, gross: orderGross, commission: storeCommission },
    deliveries: { count: deliveries, cost: riderCost, feesCollected: money(orders[0]?.deliveryFees ?? 0) },
    labBookings: { count: labs[0]?.count ?? 0, gross: labGross, commission: labCommission },
    ambulanceTrips: { count: trips[0]?.count ?? 0, gross: tripGross, commission: ambulanceCommission },
    homeCareVisits: { count: visits[0]?.count ?? 0, gross: homeCareGross, commission: homeCareCommission },
    // Cash riders collected on COD orders and have not handed over yet.
    cashWithRiders: money(partners.reduce((total, partner) => total + partner.cashInHand, 0)),
    // Coupons and wallet money are paid for by the platform, not the store.
    discountsGiven: money(orders[0]?.discounts ?? 0),
    platformNet: money(doctorCommission + storeCommission + labCommission + ambulanceCommission + homeCareCommission + (orders[0]?.deliveryFees ?? 0) - riderCost - (orders[0]?.discounts ?? 0)),
    partners,
  };
};
