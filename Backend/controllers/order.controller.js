import { randomInt } from "node:crypto";
import mongoose from "mongoose";
import Medicine from "../models/Medicine.js";
import Pharmacy from "../models/Pharmacy.js";
import PilotStation from "../models/PilotStation.js";
import Order from "../models/Order.js";
import { getCoordinates } from "../utils/geo.js";
import { findServiceArea } from "../utils/serviceArea.js";
import { adjustStock, reserveStock } from "../utils/stock.js";
import { buildTracking } from "../utils/tracking.js";

const PHARMACY_FIELDS = "name address city phone latitude longitude";
const PARTNER_FIELDS = "fullName mobile";

const findMyOrder = (req) =>
  Order.findOne({ _id: req.params.orderId, customer: req.user._id })
    .select("+deliveryCode")
    .populate("pharmacy", PHARMACY_FIELDS)
    .populate("deliveryPartner", PARTNER_FIELDS);

export const createOrder = async (req, res, next) => {
  try {
    const { items, delivery } = req.body || {};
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
      if (medicine.prescriptionRequired) {
        return res.status(422).json({
          message: "This medicine requires prescription review. Prescription upload and verification are not implemented, so it cannot be ordered yet.",
        });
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
      };
    });
    const subtotal = orderItems.reduce((total, item) => total + item.lineTotal, 0);
    const shortLine = await reserveStock(orderItems);
    if (shortLine) {
      return res.status(409).json({ message: `${shortLine.name} just ran out of stock. Please reduce the quantity.` });
    }
    const created = await Order.create({
      customer: req.user._id,
      pharmacy: pharmacy._id,
      items: orderItems,
      subtotal,
      delivery: normalizedDelivery,
      status: "requested",
      deliveryCode: String(randomInt(1000, 10000)),
      paymentStatus: "unpaid",
      isDemo: pharmacy.isDemo,
    }).catch(async (error) => {
      await adjustStock(orderItems, 1);
      throw error;
    });

    const order = await Order.findById(created._id).select("+deliveryCode").populate("pharmacy", PHARMACY_FIELDS);
    return res.status(201).json({
      message: "Order placed. The pharmacy will confirm it shortly.",
      order,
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
      { _id: req.params.orderId, customer: req.user._id, status: "requested" },
      { $set: { status: "cancelled" } },
      { returnDocument: "after" },
    ).select("+deliveryCode").populate("pharmacy", PHARMACY_FIELDS);
    if (!order) {
      return res.status(409).json({ message: "Orders can be cancelled only before the pharmacy accepts them." });
    }
    await adjustStock(order.items, 1);
    return res.json({ message: "Order cancelled.", order });
  } catch (error) {
    return next(error);
  }
};
