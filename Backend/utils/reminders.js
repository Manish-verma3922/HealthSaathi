// Appointment reminders, sent by a job that runs every minute (see server.js):
// one the day before (email + in-app) and one shortly before the visit (in-app, live and push).
import Appointment from "../models/Appointment.js";
import DoctorProfile from "../models/DoctorProfile.js";
import { notify } from "./notify.js";

export const DAY_BEFORE_MS = 24 * 60 * 60 * 1000;
export const SOON_MS = 15 * 60 * 1000;

const formatTime = (date) =>
  new Date(date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// Claims the reminder for one appointment so two servers (or two runs) never send it twice.
const claim = (appointment, which) => Appointment.findOneAndUpdate(
  { _id: appointment._id, status: "confirmed", [`reminders.${which}`]: { $exists: false } },
  { $set: { [`reminders.${which}`]: new Date() } },
  { returnDocument: "after" },
);

const sendReminder = async (appointment, which) => {
  const claimed = await claim(appointment, which);
  if (!claimed) return false;
  const doctor = await DoctorProfile.findById(claimed.doctor).select("name user clinicName clinicAddress").lean();
  const when = formatTime(claimed.scheduledAt);
  const online = claimed.consultationMode === "online";
  const forWhom = claimed.patientName ? ` for ${claimed.patientName}` : "";
  const link = online ? `/consultation/${claimed._id}` : "/my-appointments";
  const place = online
    ? "Join from My Appointments for chat and video."
    : `At ${[doctor?.clinicName, doctor?.clinicAddress].filter(Boolean).join(", ") || "the clinic"}.`;

  if (which === "dayBefore") {
    await notify(claimed.patient, {
      type: "appointment.reminder",
      title: `Reminder: appointment with ${doctor?.name ?? "your doctor"} tomorrow`,
      body: `${when}${forWhom}. ${place}`,
      link,
      email: true,
    });
  } else {
    await notify(claimed.patient, {
      type: "appointment.reminder",
      title: `Your consultation starts at ${when.split(", ").pop()}`,
      body: `With ${doctor?.name ?? "your doctor"}${forWhom}. ${place}`,
      link,
      email: true,
    });
    await notify(doctor?.user, {
      type: "appointment.reminder",
      title: `Upcoming: ${claimed.patientName || "patient"} at ${when.split(", ").pop()}`,
      body: online ? "Online consultation. Open it from your dashboard." : "Clinic visit.",
      link: online ? `/consultation/${claimed._id}` : "/doctor",
    });
  }
  return true;
};

// Sends any reminders that are due. Returns how many went out.
export const sendAppointmentReminders = async (now = new Date()) => {
  const time = now.getTime();
  let sent = 0;
  // Due "soon": the visit starts within 15 minutes and has not started yet.
  const soon = await Appointment.find({
    status: "confirmed",
    isInstant: { $ne: true },
    scheduledAt: { $gt: now, $lte: new Date(time + SOON_MS) },
    "reminders.soon": { $exists: false },
  }).select("_id").limit(200).lean();
  for (const appointment of soon) if (await sendReminder(appointment, "soon")) sent += 1;

  // Due "the day before": 24 hours ahead, skipping visits booked less than a few hours in advance.
  const dayBefore = await Appointment.find({
    status: "confirmed",
    isInstant: { $ne: true },
    scheduledAt: { $gt: new Date(time + 3 * 60 * 60 * 1000), $lte: new Date(time + DAY_BEFORE_MS) },
    "reminders.dayBefore": { $exists: false },
  }).select("_id").limit(200).lean();
  for (const appointment of dayBefore) if (await sendReminder(appointment, "dayBefore")) sent += 1;
  return sent;
};
