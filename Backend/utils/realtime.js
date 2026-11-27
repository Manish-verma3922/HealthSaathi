// Live updates over Socket.IO. Every signed-in browser joins its own "user:<id>" room;
// the consultation room and order tracking pages also join "appointment:<id>" /
// "order:<id>" after a permission check. The REST API stays the source of truth:
// events only tell the browser to fetch fresh data now instead of waiting to poll.
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/mongo-adapter";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import Order from "../models/Order.js";
import Pharmacy from "../models/Pharmacy.js";
import AmbulanceBooking from "../models/AmbulanceBooking.js";

let io = null;

const idOf = (value) => String(value?._id ?? value ?? "");

// Same rules as requireAuth: a valid token for an active account whose password has not changed since.
const authenticate = async (token) => {
  if (typeof token !== "string" || !token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub).select("+tokenVersion role isActive").lean();
    if (!user?.isActive || (payload.v ?? 0) !== (user.tokenVersion ?? 0)) return null;
    return { id: String(user._id), role: user.role };
  } catch {
    return null;
  }
};

// Whether this user may follow live events for an appointment or an order.
export const canJoinRoom = async (user, type, id) => {
  if (!mongoose.isValidObjectId(id)) return false;
  if (type === "appointment") {
    const appointment = await Appointment.findById(id).select("patient doctor").lean();
    if (!appointment) return false;
    if (idOf(appointment.patient) === user.id) return true;
    return Boolean(await DoctorProfile.exists({ _id: appointment.doctor, user: user.id }));
  }
  if (type === "order") {
    const order = await Order.findById(id).select("customer pharmacy deliveryPartner").lean();
    if (!order) return false;
    if (user.role === "admin" || [idOf(order.customer), idOf(order.deliveryPartner)].includes(user.id)) return true;
    return Boolean(await Pharmacy.exists({ _id: order.pharmacy, owner: user.id }));
  }
  if (type === "ambulance") {
    const booking = await AmbulanceBooking.findById(id).select("patient provider").lean();
    if (!booking) return false;
    return user.role === "admin" || [idOf(booking.patient), idOf(booking.provider)].includes(user.id);
  }
  return false;
};

// With several API copies (MULTI_INSTANCE=true), events are shared through MongoDB so a
// user connected to one copy still hears about changes made on another. Needs a
// database with change streams (MongoDB Atlas, or any replica set).
const ADAPTER_COLLECTION = "socket.io-adapter-events";
const mongoAdapter = async () => {
  const { db } = mongoose.connection;
  const exists = await db.listCollections({ name: ADAPTER_COLLECTION }).hasNext();
  if (!exists) await db.createCollection(ADAPTER_COLLECTION, { capped: true, size: 10_000_000 });
  return createAdapter(db.collection(ADAPTER_COLLECTION));
};

export const initRealtime = async (httpServer, { origins }) => {
  io = new Server(httpServer, {
    cors: { origin: origins },
    // Small payloads only; files and messages travel through the REST API.
    maxHttpBufferSize: 10_000,
  });
  if (process.env.MULTI_INSTANCE === "true") {
    try {
      io.adapter(await mongoAdapter());
    } catch (error) {
      console.error("Shared live updates are off (MongoDB change streams unavailable):", error.message);
    }
  }

  io.use(async (socket, next) => {
    const user = await authenticate(socket.handshake.auth?.token);
    if (!user) return next(new Error("unauthorized"));
    socket.data.user = user;
    return next();
  });

  io.on("connection", (socket) => {
    const { user } = socket.data;
    socket.join(`user:${user.id}`);

    socket.on("room:join", async ({ type, id } = {}, ack) => {
      const allowed = await canJoinRoom(user, type, id).catch(() => false);
      if (allowed) socket.join(`${type}:${id}`);
      if (typeof ack === "function") ack({ ok: allowed });
    });
    socket.on("room:leave", ({ type, id } = {}) => {
      if (["appointment", "order", "ambulance"].includes(type)) socket.leave(`${type}:${id}`);
    });
  });
  return io;
};

export const closeRealtime = () => new Promise((resolve) => {
  if (!io) return resolve();
  io.close(() => resolve());
  io = null;
  return undefined;
});

// Sends an event to every open tab of the given users. Never throws.
export const emitToUsers = (userIds, event, payload = {}) => {
  if (!io) return;
  const rooms = [...new Set((Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean).map((id) => `user:${idOf(id)}`))];
  if (rooms.length) io.to(rooms).emit(event, payload);
};

// Sends an event to everyone following one appointment or order.
export const emitToRoom = (type, id, event, payload = {}) => {
  if (io) io.to(`${type}:${idOf(id)}`).emit(event, payload);
};
