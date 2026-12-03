import { randomInt } from "node:crypto";
import mongoose from "mongoose";
import Medicine from "../models/Medicine.js";
import Pharmacy from "../models/Pharmacy.js";
import PilotStation from "../models/PilotStation.js";
import Order from "../models/Order.js";
import Prescription, { prescriptionExpiry, prescriptionMaxOrders } from "../models/Prescription.js";
import { getCoordinates } from "../utils/geo.js";
import { findServiceArea } from "../utils/serviceArea.js";
import { adjustStock, reserveStock } from "../utils/stock.js";
import { buildTracking } from "../utils/tracking.js";
import { PAYMENT_WINDOW_MS, markOnlineOrderPaid, refundIfPaid, releaseOrderExtras, releasePrescriptionUse } from "../utils/payments.js";
import { checkCoupon, redeemCoupon, releaseCoupon } from "../utils/coupons.js";
import { payFromWallet, walletBalance } from "../utils/wallet.js";

const money = (value) => Math.round(value * 100) / 100;
import { inBackground, notifyNewOrder, notifyOrderCancelledByCustomer } from "../utils/notify.js";
import { resolvePerson } from "../utils/health.js";
import {
  createPaymentOrder,
  isOnlinePaymentEnabled,
  isValidCheckoutSignature,
  publicKeyId,
} from "../utils/razorpay.js";
import { deliveryFeeFor, orderTotal } from "../utils/deliveryCharges.js";
import MedicalStoreProfile from "../models/MedicalStoreProfile.js";
import { renderOrderReceiptPdf } from "../utils/orderReceiptPdf.js";

const PHARMACY_FIELDS = "name address city phone latitude longitude";
const PARTNER_FIELDS = "fullName mobile";

const findMyOrder = (req) =>
  Order.findOne({ _id: req.params.orderId, customer: req.user._id })
    .select("+deliveryCode")
    .populate("pharmacy", PHARMACY_FIELDS)
    .populate("deliveryPartner", PARTNER_FIELDS);

// What the browser needs to open Razorpay Checkout for a pending order.
const checkoutDetails = (order, user) => ({
  keyId: publicKeyId(),
  razorpayOrderId: order.payment.razorpayOrderId,
  amount: Math.round(orderTotal(order) * 100),
  currency: "INR",
  expiresAt: order.payment.expiresAt,
  prefill: { name: user.fullName, email: user.email, contact: user.mobile },
});

export const createOrder = async (req, res, next) => {
  try {
    const { items, delivery, memberId } = req.body || {};
    const person = await resolvePerson(req.user, memberId);
    if (person.error) return res.status(person.status).json({ message: person.error });
    let paymentMethod = req.body?.paymentMethod ?? "cod";
    if (!["cod", "online"].includes(paymentMethod)) {
      return res.status(400).json({ message: "Choose cash on delivery or online payment." });
    }
    if (paymentMethod === "online" && !isOnlinePaymentEnabled()) {
      return res.status(422).json({ message: "Online payment is not available right now. Please choose cash on delivery." });
    }
    if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
      return res.status(400).json({ message: "An order must contain between 1 and 20 different items." });
    }
    if (items.some((item) =>
      !item ||
      !mongoose.isValidObjectId(item.medicineId) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 20
    )) {
      return res.status(400).json({ message: "Each item needs a valid medicineId and a quantity from 1 to 20." });
    }

    const medicineIds = items.map((item) => item.medicineId);
    if (new Set(medicineIds.map(String)).size !== medicineIds.length) {
      return res.status(400).json({ message: "Each medicine can appear only once in the order." });
    }
    const medicines = await Medicine.find({ _id: { $in: medicineIds }, isActive: true });
    if (medicines.length !== items.length) {
      return res.status(400).json({ message: "One or more medicines are unavailable." });
    }
    const pharmacyIds = new Set(medicines.map((medicine) => medicine.pharmacy.toString()));
    if (pharmacyIds.size !== 1) {
      return res.status(400).json({ message: "An order can contain items from one pharmacy only." });
    }

    const byId = new Map(medicines.map((medicine) => [medicine._id.toString(), medicine]));
    for (const item of items) {
      const medicine = byId.get(item.medicineId.toString());
      if (medicine.stockQuantity < item.quantity) {
        return res.status(409).json({ message: `${medicine.name} does not have enough stock.` });
      }
      if (medicine.expiryDate && medicine.expiryDate <= new Date()) {
        return res.status(409).json({ message: `${medicine.name} is out of date at this pharmacy. Remove it from your cart.` });
      }
    }

    // Prescription medicines need the patient’s own uploaded prescription.
    const needsPrescription = medicines.some((medicine) => medicine.prescriptionRequired);
    let prescription = null;
    if (needsPrescription) {
      const prescriptionId = req.body?.prescriptionId;
      prescription = mongoose.isValidObjectId(prescriptionId)
        ? await Prescription.findOne({ _id: prescriptionId, patient: req.user._id }).select("_id validUntil createdAt ordersPlaced").lean()
        : null;
      if (!prescription) {
        return res.status(422).json({ message: "Upload your prescription to order prescription medicines." });
      }
      if (prescriptionExpiry(prescription) <= new Date()) {
        return res.status(422).json({ message: "This prescription has expired. Upload a recent prescription from your doctor." });
      }
      if ((prescription.ordersPlaced ?? 0) >= prescriptionMaxOrders()) {
        return res.status(422).json({ message: "This prescription has already been used for the most orders allowed. Upload a new prescription." });
      }
    }

    if (!delivery || !["address", "station"].includes(delivery.mode)) {
      return res.status(400).json({ message: "Choose a supported delivery mode." });
    }
    const pharmacy = await Pharmacy.findById([...pharmacyIds][0]);
    if (!pharmacy || !pharmacy.isActive) {
      return res.status(409).json({ message: "The selected pharmacy is unavailable." });
    }
    const pharmacyArea = await findServiceArea(pharmacy);
    if (!pharmacyArea) {
      return res.status(409).json({ message: "This pharmacy is outside our delivery areas right now." });
    }

    let normalizedDelivery;
    if (delivery.mode === "address") {
      const address = typeof delivery.address === "string" ? delivery.address.trim() : "";
      if (address.length < 8 || address.length > 500) {
        return res.status(400).json({ message: "Enter a delivery address between 8 and 500 characters." });
      }
      const destination = getCoordinates(delivery);
      if (!destination) {
        return res.status(400).json({ message: "Choose your delivery location on the map or with location search." });
      }
      const destinationArea = await findServiceArea(destination);
      if (!destinationArea) {
        return res.status(422).json({ message: "We are not available at your delivery location yet." });
      }
      if (destinationArea.areaId !== pharmacyArea.areaId) {
        return res.status(422).json({
          message: `This pharmacy delivers only within ${pharmacyArea.name}. Choose a pharmacy near your delivery location.`,
        });
      }
      normalizedDelivery = { mode: "address", address, destination };
    } else {
      const { stationId, trainNumber, coachNumber, trainArrival } = delivery;
      const arrival = new Date(trainArrival);
      if (
        typeof stationId !== "string" ||
        typeof trainNumber !== "string" ||
        !trainNumber.trim() ||
        typeof coachNumber !== "string" ||
        !coachNumber.trim() ||
        !trainArrival ||
        Number.isNaN(arrival.getTime()) ||
        arrival <= new Date()
      ) {
        return res.status(400).json({ message: "Valid station handover and future train arrival details are required." });
      }
      if (stationId !== pharmacy.stationId) {
        return res.status(400).json({ message: "Station handover must use the station served by the selected pharmacy." });
      }
      const station = await PilotStation.findOne({ stationId, isActive: true });
      if (!station) return res.status(400).json({ message: "The selected pilot station is unavailable." });
      normalizedDelivery = {
        mode: "station",
        stationId,
        trainNumber: trainNumber.trim(),
        coachNumber: coachNumber.trim(),
        trainArrival: arrival,
        destination: { latitude: station.latitude, longitude: station.longitude },
      };
    }

    const orderItems = items.map(({ medicineId, quantity }) => {
      const medicine = byId.get(medicineId.toString());
      return {
        medicine: medicine._id,
        name: medicine.name,
        quantity,
        unitPrice: medicine.price,
        lineTotal: medicine.price * quantity,
        gstRate: medicine.gstRate ?? 12,
      };
    });
    const subtotal = orderItems.reduce((total, item) => total + item.lineTotal, 0);
    const deliveryFee = deliveryFeeFor(subtotal);

    // Offer code, then wallet money; what is left is paid online or in cash.
    let coupon = null;
    let discount = 0;
    if (typeof req.body?.couponCode === "string" && req.body.couponCode.trim()) {
      const checked = await checkCoupon({ code: req.body.couponCode, userId: req.user._id, subtotal });
      if (checked.error) return res.status(422).json({ message: checked.error });
      ({ coupon, discount } = checked);
    }
    const beforeWallet = money(subtotal + deliveryFee - discount);
    const walletUsed = req.body?.useWallet === true ? money(Math.min(await walletBalance(req.user._id), beforeWallet)) : 0;
    const total = money(beforeWallet - walletUsed);
    // Nothing left to pay: no online payment is needed.
    if (total <= 0) paymentMethod = "cod";
    const shortLine = await reserveStock(orderItems);
    if (shortLine) {
      return res.status(409).json({ message: `${shortLine.name} just ran out of stock. Please reduce the quantity.` });
    }
    const created = await Order.create({
      customer: req.user._id,
      member: person.member?._id ?? null,
      patientName: person.name,
      pharmacy: pharmacy._id,
      items: orderItems,
      subtotal,
      deliveryFee,
      couponCode: coupon?.code ?? "",
      discount,
      walletUsed,
      total,
      delivery: normalizedDelivery,
      // Online orders wait for payment before the pharmacy sees them.
      status: paymentMethod === "online" ? "payment_pending" : "requested",
      deliveryCode: String(randomInt(1000, 10000)),
      paymentMethod,
      paymentStatus: "unpaid",
      ...(prescription && { prescription: prescription._id, prescriptionReview: { status: "pending" } }),
      ...(paymentMethod === "online" && { payment: { expiresAt: new Date(Date.now() + PAYMENT_WINDOW_MS) } }),
      isDemo: pharmacy.isDemo,
    }).catch(async (error) => {
      await adjustStock(orderItems, 1);
      throw error;
    });

    // Take the coupon use and wallet money now; undo the order if either was used up meanwhile.
    const couponOk = !coupon || await redeemCoupon({ coupon, userId: req.user._id, orderId: created._id, amount: discount });
    const walletOk = couponOk && await payFromWallet({ userId: req.user._id, orderId: created._id, amount: walletUsed });
    if (!couponOk || !walletOk) {
      if (couponOk && coupon) await releaseCoupon(created._id);
      await Order.updateOne({ _id: created._id }, { $set: { status: "cancelled", rejectionReason: "Coupon or wallet could not be applied." } });
      await adjustStock(orderItems, 1);
      return res.status(409).json({ message: !couponOk ? "This coupon was just used up. Try again without it." : "Your wallet balance changed. Please try again." });
    }

    if (paymentMethod === "online") {
      try {
        const razorpayOrder = await createPaymentOrder({
          amount: total,
          receipt: String(created._id),
          notes: { orderId: String(created._id) },
        });
        created.payment.razorpayOrderId = razorpayOrder.id;
        await created.save();
      } catch (error) {
        created.status = "cancelled";
        created.rejectionReason = "Online payment could not be started.";
        await created.save();
        await adjustStock(orderItems, 1);
        await releaseOrderExtras(created);
        console.error("Razorpay order creation failed:", error.message);
        return res.status(502).json({ message: "Online payment could not be started. Please try again or choose cash on delivery." });
      }
    }

    if (prescription) await Prescription.updateOne({ _id: prescription._id }, { $inc: { ordersPlaced: 1 } });
    if (paymentMethod === "cod") inBackground(notifyNewOrder(created));
    const order = await Order.findById(created._id).select("+deliveryCode").populate("pharmacy", PHARMACY_FIELDS);
    return res.status(201).json({
      message: paymentMethod === "online"
        ? "Complete the payment to send your order to the pharmacy."
        : "Order placed. The pharmacy will confirm it shortly.",
      order,
      ...(paymentMethod === "online" && { checkout: checkoutDetails(order, req.user) }),
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ customer: req.user._id })
      .select("+deliveryCode")
      .populate("pharmacy", PHARMACY_FIELDS)
      .populate("deliveryPartner", PARTNER_FIELDS)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ count: orders.length, orders });
  } catch (error) {
    return next(error);
  }
};

export const getMyOrder = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(400).json({ message: "Order identifier is invalid." });
    }
    const order = await findMyOrder(req).lean();
    if (!order) return res.status(404).json({ message: "Order was not found." });
    return res.json({ order });
  } catch (error) {
    return next(error);
  }
};

export const getMyOrderTracking = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(400).json({ message: "Order identifier is invalid." });
    }
    const order = await findMyOrder(req).lean();
    if (!order) return res.status(404).json({ message: "Order was not found." });
    return res.json({ order, tracking: await buildTracking(order) });
  } catch (error) {
    return next(error);
  }
};

export const cancelMyOrder = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(400).json({ message: "Order identifier is invalid." });
    }
    const order = await Order.findOneAndUpdate(
      { _id: req.params.orderId, customer: req.user._id, status: { $in: ["payment_pending", "requested"] } },
      { $set: { status: "cancelled" } },
      { returnDocument: "after" },
    ).select("+deliveryCode").populate("pharmacy", PHARMACY_FIELDS);
    if (!order) {
      return res.status(409).json({ message: "Orders can be cancelled only before the pharmacy accepts them." });
    }
    await adjustStock(order.items, 1);
    await releasePrescriptionUse(order.prescription);
    await releaseOrderExtras(order);
    await refundIfPaid(order);
    // The pharmacy only knew about orders that had reached it (cash orders, or paid online ones).
    if (order.paymentMethod === "cod" || order.paymentStatus !== "unpaid") inBackground(notifyOrderCancelledByCustomer(order));
    return res.json({
      message: order.paymentStatus === "unpaid" ? "Order cancelled." : "Order cancelled. Your refund has been started.",
      order,
    });
  } catch (error) {
    return next(error);
  }
};

// Checkout success: verify Razorpay's signature, then release the order to the pharmacy.
export const verifyMyPayment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(400).json({ message: "Order identifier is invalid." });
    }
    const { razorpayOrderId, razorpayPaymentId, signature } = req.body || {};
    const order = await Order.findOne({ _id: req.params.orderId, customer: req.user._id });
    if (!order || order.paymentMethod !== "online") return res.status(404).json({ message: "Online order was not found." });
    if (order.payment.razorpayOrderId !== razorpayOrderId || !razorpayPaymentId
      || !isValidCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature })) {
      return res.status(400).json({ message: "Payment could not be verified. If money was deducted it will be refunded automatically." });
    }
    await markOnlineOrderPaid(razorpayOrderId, razorpayPaymentId);
    const updated = await findMyOrder(req).lean();
    if (updated.status === "cancelled") {
      return res.status(409).json({
        message: "This order had already expired, so your payment is being refunded. Please place the order again.",
        order: updated,
      });
    }
    return res.json({ message: "Payment received. Your order is on its way to the pharmacy.", order: updated });
  } catch (error) {
    return next(error);
  }
};

// Re-open checkout for an order whose payment was not finished yet.
export const resumeMyPayment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(400).json({ message: "Order identifier is invalid." });
    }
    const order = await Order.findOne({
      _id: req.params.orderId,
      customer: req.user._id,
      status: "payment_pending",
      "payment.expiresAt": { $gt: new Date() },
    });
    if (!order?.payment?.razorpayOrderId) {
      return res.status(409).json({ message: "This order is no longer waiting for payment." });
    }
    return res.json({ checkout: checkoutDetails(order, req.user) });
  } catch (error) {
    return next(error);
  }
};

// A PDF receipt for the customer's order (once it is no longer waiting for payment).
export const downloadMyReceipt = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.orderId)) {
      return res.status(400).json({ message: "Order identifier is invalid." });
    }
    const order = await Order.findOne({ _id: req.params.orderId, customer: req.user._id }).lean();
    if (!order) return res.status(404).json({ message: "Order was not found." });
    if (order.status === "payment_pending") {
      return res.status(409).json({ message: "The receipt is available once the order is paid." });
    }
    const pharmacy = await Pharmacy.findById(order.pharmacy).select("name address city phone owner").lean();
    const store = pharmacy?.owner
      ? await MedicalStoreProfile.findOne({ user: pharmacy.owner }).select("gstNumber drugLicenseNumber").lean()
      : null;
    const buffer = await renderOrderReceiptPdf({ order, pharmacy, store, customer: req.user });
    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Receipt-${String(order._id).slice(-8).toUpperCase()}.pdf"`,
      "Cache-Control": "private, no-store",
    });
    return res.send(buffer);
  } catch (error) {
    return next(error);
  }
};
