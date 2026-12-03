import { logAccess } from "../utils/accessLog.js";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import Appointment from "../models/Appointment.js";
import CallSignal from "../models/CallSignal.js";
import ConsultationMessage from "../models/ConsultationMessage.js";
import { MAX_PRESCRIPTION_BYTES, detectFileType, openFile, saveFile } from "../utils/prescriptionFiles.js";
import { inBackground, notify } from "../utils/notify.js";
import { expireInstantRequests } from "../utils/instant.js";
import { emitToRoom } from "../utils/realtime.js";

// Tells both people in the room to fetch fresh data now (messages, call state or signals).
const ping = (appointment, event) => emitToRoom("appointment", appointment._id, event, { appointmentId: String(appointment._id) });

const FILE_BUCKET = "consultation_files";
// Patients can still send reports for a week after the doctor completes the visit.
const FOLLOW_UP_MS = 7 * 24 * 60 * 60 * 1000;
// An unanswered call stops ringing after this long and is logged as missed.
const RING_TIMEOUT_MS = 45_000;
// A call nobody ended (both browsers closed) is cleared after this long.
const STALE_CALL_MS = 3 * 60 * 60 * 1000;
// Only the first message of a burst sends a notification.
const NOTIFY_GAP_MS = 10 * 60 * 1000;

const idOf = (value) => String(value?._id ?? value ?? "");

// ---------- Access ----------

// Loads the appointment and checks that the signed-in user is its patient or its doctor.
export const loadConsultation = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.appointmentId)) {
      return res.status(400).json({ message: "Appointment identifier is invalid." });
    }
    const appointment = await Appointment.findById(req.params.appointmentId)
      .populate("patient", "fullName profileImage mobile")
      .populate("doctor", "user name profileImage specialization");
    const me = idOf(req.user._id);
    const role = appointment && idOf(appointment.patient) === me
      ? "patient"
      : appointment && idOf(appointment.doctor?.user) === me ? "doctor" : null;
    // Not found and not allowed look the same, so ids cannot be probed.
    if (!role) return res.status(404).json({ message: "Consultation was not found." });
    req.appointment = appointment;
    req.myRole = role;
    req.otherUserId = role === "patient" ? appointment.doctor.user : appointment.patient._id;
    req.myName = role === "patient" ? appointment.patient.fullName : appointment.doctor.name;
    return next();
  } catch (error) {
    return next(error);
  }
};

const canChat = (appointment) =>
  appointment.status === "confirmed"
  || (appointment.status === "completed" && Date.now() - new Date(appointment.completedAt || 0).getTime() < FOLLOW_UP_MS);

const canCall = (appointment) => appointment.status === "confirmed";

const closedMessage = (appointment) => {
  if (appointment.status === "payment_pending") return "Pay the consultation fee from My Appointments to send this request to the doctor.";
  if (appointment.status === "requested") return "The doctor has not confirmed this appointment yet.";
  return "This consultation is closed.";
};

// ---------- Calls ----------

const callLabel = (call, durationMs) => {
  const kind = call.kind === "video" ? "Video call" : "Voice call";
  if (!call.answeredAt) return `Missed ${kind.toLowerCase()}`;
  const minutes = Math.max(1, Math.round(durationMs / 60_000));
  return `${kind} · ${minutes} min`;
};

// Ends the current call (if it is still `callId`) and logs it in the chat.
const finishCall = async (appointment, callId, endedBy) => {
  const now = new Date();
  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, "call.callId": callId, "call.status": { $in: ["ringing", "active"] } },
    { $set: { "call.status": "ended", "call.endedAt": now } },
    { returnDocument: "after" },
  );
  if (!updated) return appointment.call;
  ping(appointment, "consultation:call");
  const { call } = updated;
  const duration = call.answeredAt ? now - call.answeredAt : 0;
  await ConsultationMessage.create({
    appointment: appointment._id,
    sender: call.startedBy,
    senderRole: idOf(call.startedBy) === idOf(appointment.patient) ? "patient" : "doctor",
    kind: "call",
    text: callLabel(call, duration),
  });
  if (!call.answeredAt && endedBy !== "callee") {
    const other = idOf(call.startedBy) === idOf(appointment.patient) ? appointment.doctor.user : appointment.patient._id;
    inBackground(notify(other, {
      type: "consultation.missed_call",
      title: `Missed ${call.kind === "video" ? "video" : "voice"} call`,
      body: "Open the consultation to call back.",
      link: `/consultation/${appointment._id}`,
    }));
  }
  return updated.call;
};

// Clears calls that rang out or were abandoned, so the room never gets stuck "in a call".
const currentCall = async (appointment) => {
  const call = appointment.call;
  if (!call?.callId || call.status === "ended") return call?.callId ? call : null;
  const age = Date.now() - new Date(call.startedAt).getTime();
  if ((call.status === "ringing" && age > RING_TIMEOUT_MS) || age > STALE_CALL_MS) {
    return finishCall(appointment, call.callId, "timeout");
  }
  return call;
};

const publicCall = (call) => (call?.callId ? {
  callId: call.callId,
  kind: call.kind,
  status: call.status,
  startedBy: call.startedBy,
  startedAt: call.startedAt,
  answeredAt: call.answeredAt,
  endedAt: call.endedAt,
} : null);

// STUN finds each browser's public address; a TURN relay (optional, from .env) is needed
// when both sides sit behind strict mobile or office networks.
const iceServers = () => {
  const servers = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  if (process.env.TURN_URL) {
    servers.push({
      urls: process.env.TURN_URL.split(",").map((url) => url.trim()),
      username: process.env.TURN_USERNAME || "",
      credential: process.env.TURN_CREDENTIAL || "",
    });
  }
  return servers;
};

// ---------- Room ----------

export const getConsultation = async (req, res, next) => {
  try {
    const { appointment } = req;
    // A patient waiting on an instant request polls this; let it expire on time.
    if (appointment.isInstant && appointment.status === "requested" && appointment.requestExpiresAt <= new Date()) {
      await expireInstantRequests();
      const fresh = await Appointment.findById(appointment._id).select("status statusReason").lean();
      appointment.status = fresh.status;
      appointment.statusReason = fresh.statusReason;
    }
    if (!appointment.consultationStartedAt && canChat(appointment)) {
      appointment.consultationStartedAt = new Date();
      await Appointment.updateOne({ _id: appointment._id }, { $set: { consultationStartedAt: appointment.consultationStartedAt } });
    }
    const other = req.myRole === "patient"
      ? { name: appointment.doctor.name, profileImage: appointment.doctor.profileImage, subtitle: appointment.doctor.specialization }
      : {
        name: appointment.patientName || appointment.patient.fullName,
        profileImage: appointment.member ? "" : appointment.patient.profileImage,
        subtitle: appointment.member ? `Patient · booked by ${appointment.patient.fullName}` : "Patient",
      };
    return res.json({
      consultation: {
        appointmentId: appointment._id,
        status: appointment.status,
        scheduledAt: appointment.scheduledAt,
        consultationMode: appointment.consultationMode,
        isInstant: appointment.isInstant,
        requestExpiresAt: appointment.requestExpiresAt,
        statusReason: appointment.statusReason,
        patientNote: appointment.patientNote,
        myRole: req.myRole,
        other,
        canChat: canChat(appointment),
        canCall: canCall(appointment),
        closedMessage: canChat(appointment) ? "" : closedMessage(appointment),
      },
      call: publicCall(await currentCall(appointment)),
      iceServers: iceServers(),
    });
  } catch (error) {
    return next(error);
  }
};

const MESSAGE_FIELDS = "sender senderRole kind text file.fileName file.mimeType file.size readAt createdAt";

// Returns messages after `after` (a message id) plus the call state, and marks the
// other person's messages as read because this person has the room open.
export const getMessages = async (req, res, next) => {
  try {
    const filter = { appointment: req.appointment._id };
    if (typeof req.query.after === "string" && mongoose.isValidObjectId(req.query.after)) {
      filter._id = { $gt: new mongoose.Types.ObjectId(req.query.after) };
    }
    const [messages, read] = await Promise.all([
      ConsultationMessage.find(filter).select(MESSAGE_FIELDS).sort({ _id: 1 }).limit(200).lean(),
      ConsultationMessage.updateMany(
        { appointment: req.appointment._id, sender: req.otherUserId, readAt: null },
        { $set: { readAt: new Date() } },
      ),
    ]);
    // Blue ticks for the sender.
    if (read.modifiedCount) ping(req.appointment, "consultation:read");
    // Read receipts for my own recent messages, so ticks turn blue without refetching everything.
    const lastRead = await ConsultationMessage.findOne({ appointment: req.appointment._id, sender: req.user._id, readAt: { $ne: null } })
      .sort({ _id: -1 }).select("_id").lean();
    return res.json({
      messages,
      lastReadByOther: lastRead?._id ?? null,
      call: publicCall(await currentCall(req.appointment)),
    });
  } catch (error) {
    return next(error);
  }
};

const notifyNewMessage = async (req, preview) => {
  const previous = await ConsultationMessage.findOne({
    appointment: req.appointment._id,
    sender: req.user._id,
    createdAt: { $gte: new Date(Date.now() - NOTIFY_GAP_MS) },
  }).sort({ _id: -1 }).skip(1).select("_id").lean();
  if (previous) return;
  await notify(req.otherUserId, {
    type: "consultation.message",
    title: `New message from ${req.myName}`,
    body: preview,
    link: `/consultation/${req.appointment._id}`,
  });
};

// Body: { text } for a message, or { fileName, data } (base64 or data: URL) for a photo or PDF.
export const sendMessage = async (req, res, next) => {
  try {
    if (!canChat(req.appointment)) return res.status(409).json({ message: closedMessage(req.appointment) });
    const { text, fileName, data } = req.body || {};
    const base = { appointment: req.appointment._id, sender: req.user._id, senderRole: req.myRole };

    let message;
    if (typeof data === "string" && data) {
      const base64 = data.replace(/^data:[^;]+;base64,/, "");
      if (!/^[A-Za-z0-9+/]+=*$/.test(base64)) return res.status(400).json({ message: "The file could not be read." });
      const buffer = Buffer.from(base64, "base64");
      if (buffer.length === 0) return res.status(400).json({ message: "The file is empty." });
      if (buffer.length > MAX_PRESCRIPTION_BYTES) return res.status(413).json({ message: "Files must be 5 MB or smaller." });
      const mimeType = detectFileType(buffer);
      if (!mimeType) return res.status(415).json({ message: "Send a photo (JPG or PNG) or a PDF document." });
      const safeName = (typeof fileName === "string" && fileName.trim() ? fileName.trim() : "document")
        .replace(/[^\w.\- ]+/g, "_")
        .slice(0, 120);
      const fileId = await saveFile(buffer, { fileName: safeName, mimeType, ownerId: req.user._id }, FILE_BUCKET);
      message = await ConsultationMessage.create({
        ...base,
        kind: "file",
        text: typeof text === "string" ? text.trim().slice(0, 4000) : "",
        file: { fileId, fileName: safeName, mimeType, size: buffer.length },
      });
    } else {
      const body = typeof text === "string" ? text.trim() : "";
      if (!body) return res.status(400).json({ message: "Type a message or attach a file." });
      if (body.length > 4000) return res.status(400).json({ message: "Messages can be up to 4000 characters." });
      message = await ConsultationMessage.create({ ...base, kind: "text", text: body });
    }

    ping(req.appointment, "consultation:message");
    inBackground(notifyNewMessage(req, message.kind === "file" ? `📎 ${message.file.fileName}` : message.text.slice(0, 120)));
    const result = message.toObject();
    delete result.file?.fileId;
    return res.status(201).json({ message: result });
  } catch (error) {
    return next(error);
  }
};

export const downloadFile = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.messageId)) return res.status(400).json({ message: "File identifier is invalid." });
    const message = await ConsultationMessage.findOne({ _id: req.params.messageId, appointment: req.appointment._id, kind: "file" }).lean();
    if (!message?.file?.fileId) return res.status(404).json({ message: "File was not found." });
    if (req.myRole === "doctor") logAccess(req, { subject: req.appointment.patient._id, action: "consultation_file.view", resourceId: message._id });
    res.set({
      "Content-Type": message.file.mimeType,
      "Content-Disposition": `inline; filename="${message.file.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    });
    const stream = openFile(message.file.fileId, FILE_BUCKET);
    stream.once("error", next);
    return stream.pipe(res);
  } catch (error) {
    return next(error);
  }
};

// ---------- Call control and signalling ----------

export const startCall = async (req, res, next) => {
  try {
    if (!canCall(req.appointment)) return res.status(409).json({ message: "Calls are available only for confirmed appointments." });
    const kind = req.body?.kind === "audio" ? "audio" : "video";
    const existing = await currentCall(req.appointment);
    if (existing && existing.status !== "ended") {
      return res.status(409).json({ message: "A call is already in progress.", call: publicCall(existing) });
    }
    const call = { callId: randomUUID(), kind, status: "ringing", startedBy: req.user._id, startedAt: new Date() };
    // Guard against both people pressing "call" at the same moment.
    const updated = await Appointment.findOneAndUpdate(
      { _id: req.appointment._id, $or: [{ "call.status": { $exists: false } }, { "call.status": "ended" }, { "call.callId": existing?.callId ?? "__none__" }] },
      { $set: { call } },
      { returnDocument: "after" },
    );
    if (!updated) return res.status(409).json({ message: "A call is already in progress." });
    ping(req.appointment, "consultation:call");
    inBackground(notify(req.otherUserId, {
      type: "consultation.call",
      title: `Incoming ${kind === "video" ? "video" : "voice"} call from ${req.myName}`,
      body: "Open the consultation to answer.",
      link: `/consultation/${req.appointment._id}`,
    }));
    return res.status(201).json({ call: publicCall(updated.call) });
  } catch (error) {
    return next(error);
  }
};

const readCallId = (req, res) => {
  const callId = typeof req.body?.callId === "string" ? req.body.callId : req.query.callId;
  if (typeof callId !== "string" || !/^[0-9a-f-]{36}$/.test(callId)) {
    res.status(400).json({ message: "Call identifier is invalid." });
    return null;
  }
  return callId;
};

export const answerCall = async (req, res, next) => {
  try {
    const callId = readCallId(req, res);
    if (!callId) return undefined;
    const updated = await Appointment.findOneAndUpdate(
      { _id: req.appointment._id, "call.callId": callId, "call.status": "ringing", "call.startedBy": { $ne: req.user._id } },
      { $set: { "call.status": "active", "call.answeredAt": new Date() } },
      { returnDocument: "after" },
    );
    if (!updated) return res.status(409).json({ message: "This call has already ended." });
    ping(req.appointment, "consultation:call");
    return res.json({ call: publicCall(updated.call) });
  } catch (error) {
    return next(error);
  }
};

export const endCall = async (req, res, next) => {
  try {
    const callId = readCallId(req, res);
    if (!callId) return undefined;
    const isCallee = idOf(req.appointment.call?.startedBy) !== idOf(req.user._id);
    const call = await finishCall(req.appointment, callId, isCallee ? "callee" : "caller");
    return res.json({ call: publicCall(call) });
  } catch (error) {
    return next(error);
  }
};

export const sendSignal = async (req, res, next) => {
  try {
    const callId = readCallId(req, res);
    if (!callId) return undefined;
    const { type, payload } = req.body || {};
    if (!["offer", "answer", "candidate"].includes(type) || !payload || typeof payload !== "object") {
      return res.status(400).json({ message: "Signal type or payload is invalid." });
    }
    if (JSON.stringify(payload).length > 20_000) return res.status(413).json({ message: "Signal is too large." });
    const call = req.appointment.call;
    if (call?.callId !== callId || call.status === "ended") return res.status(409).json({ message: "This call has ended." });
    await CallSignal.create({ appointment: req.appointment._id, callId, from: req.user._id, type, payload });
    ping(req.appointment, "consultation:signal");
    return res.status(201).json({ ok: true });
  } catch (error) {
    return next(error);
  }
};

// The other browser's signals for this call, after the given signal id.
export const getSignals = async (req, res, next) => {
  try {
    const callId = readCallId(req, res);
    if (!callId) return undefined;
    const filter = { appointment: req.appointment._id, callId, from: { $ne: req.user._id } };
    if (typeof req.query.after === "string" && mongoose.isValidObjectId(req.query.after)) {
      filter._id = { $gt: new mongoose.Types.ObjectId(req.query.after) };
    }
    const signals = await CallSignal.find(filter).select("type payload").sort({ _id: 1 }).limit(100).lean();
    return res.json({ signals, call: publicCall(await currentCall(req.appointment)) });
  } catch (error) {
    return next(error);
  }
};
