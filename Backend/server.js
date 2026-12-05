import "dotenv/config";
import http from "node:http";
import mongoose from "mongoose";
import app from "./app.js";
import connectDB from "./config/db.js";
import { expireUnpaidOrders } from "./utils/payments.js";
import { assignWaitingOrders } from "./utils/riderAssignment.js";
import { sweepAmbulanceRequests } from "./utils/ambulance.js";
import { expireUnpaidLabBookings } from "./utils/labBookings.js";
import { expireInstantRequests } from "./utils/instant.js";
import { expireUnpaidAppointments } from "./utils/appointmentPayments.js";
import Appointment from "./models/Appointment.js";
import { closeRealtime, initRealtime } from "./utils/realtime.js";
import { sendAppointmentReminders } from "./utils/reminders.js";
import { startAiLearning, stopAiLearning } from "./ai-assistant/index.js";
import { recordError } from "./utils/errorLog.js";
import { isJobLeader, startJobLock, stopJobLock } from "./utils/jobLock.js";
import { isAlertingEnabled, sendAlert } from "./utils/alerts.js";
import { sendMedicineReminders } from "./utils/medicineReminders.js";
import { sendExpiryAlerts } from "./utils/expiryAlerts.js";
import { sendVaccinationReminders } from "./utils/vaccinations.js";
import { sendDailySummary } from "./utils/dailySummary.js";
import { sendRepeatOrderReminders } from "./utils/repeatOrders.js";
import { expireBloodRequests } from "./controllers/blood.controller.js";
import { sweepCarePlans } from "./controllers/carePlan.controller.js";
import { backfillCompositionKeys } from "./utils/generics.js";

const validateEnvironment = () => {
  const problems = [];
  if (!process.env.MONGODB_URI) problems.push("MONGODB_URI is not configured.");
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    problems.push("JWT_SECRET must be configured with at least 32 characters.");
  }
  if (process.env.NODE_ENV === "production") {
    if (!isAlertingEnabled()) console.warn("ALERT_EMAIL is not set: nobody will be emailed when the server has errors.");
    if (!process.env.CLIENT_ORIGIN) problems.push("CLIENT_ORIGIN must list the deployed frontend origin in production.");
    if (/localhost|127\.0\.0\.1/.test(process.env.MONGODB_URI || "")) {
      problems.push("MONGODB_URI points at a local database in production.");
    }
  }
  if (problems.length) throw new Error(problems.join(" "));
};

// A failed background job is logged and shows up in the admin panel's error list.
const jobFailed = (name) => (error) => {
  console.error(`${name}:`, error.message);
  recordError({ source: "server", error, where: `job: ${name}` });
};

const startServer = async () => {
  validateEnvironment();
  await connectDB();
  // The appointment slot index now also covers unpaid bookings; rebuild it if an older copy exists.
  await Appointment.syncIndexes().catch(jobFailed("Appointment index sync failed"));
  const port = Number(process.env.PORT || 5000);
  const server = http.createServer(app);
  // Live updates (Socket.IO) share the API's port and allowed origins.
  await startJobLock();
  await initRealtime(server, {
    origins: (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",").map((origin) => origin.trim()),
  });
  server.listen(port, () => console.log(`Health Saathi API listening on port ${port}`));

  // Drop online orders and consultations whose payment was never finished.
  const expiryTimer = setInterval(() => {
    if (!isJobLeader()) return;
    expireUnpaidOrders().catch(jobFailed("Order expiry failed"));
    expireUnpaidAppointments().catch(jobFailed("Appointment expiry failed"));
    sendAppointmentReminders().catch(jobFailed("Appointment reminders failed"));
    sendMedicineReminders().catch(jobFailed("Medicine reminders failed"));
    expireUnpaidLabBookings().catch(jobFailed("Lab booking expiry failed"));
    sendDailySummary().catch(jobFailed("Daily admin summary failed"));
  }, 60_000);
  expiryTimer.unref();

  // Hand accepted orders that are still waiting to the nearest free delivery partner.
  const assignTimer = setInterval(() => {
    if (!isJobLeader()) return;
    assignWaitingOrders({ force: true }).catch(jobFailed("Auto-assign failed"));
    expireInstantRequests().catch(jobFailed("Instant request expiry failed"));
  }, 30_000);
  assignTimer.unref();

  // Ambulance requests: move unanswered offers to the next nearest ambulance and keep searching.
  const ambulanceTimer = setInterval(() => {
    if (!isJobLeader()) return;
    sweepAmbulanceRequests().catch(jobFailed("Ambulance dispatch failed"));
  }, 5_000);
  ambulanceTimer.unref();

  // Hourly: expiring stock alerts for stores, children's vaccine reminders, finding the
  // salt of new listings so cheaper substitutes can be offered, monthly refill reminders,
  // closing old blood requests, and care plan renewals.
  const hourlyJobs = () => {
    if (!isJobLeader()) return;
    sendExpiryAlerts().catch(jobFailed("Expiry alerts failed"));
    sendVaccinationReminders().catch(jobFailed("Vaccination reminders failed"));
    backfillCompositionKeys().catch(jobFailed("Medicine salt lookup failed"));
    sendRepeatOrderReminders().catch(jobFailed("Monthly refill reminders failed"));
    expireBloodRequests().catch(jobFailed("Blood request expiry failed"));
    sweepCarePlans().catch(jobFailed("Care plan renewals failed"));
  };
  const hourlyTimer = setInterval(hourlyJobs, 60 * 60 * 1000);
  hourlyTimer.unref();
  setTimeout(hourlyJobs, 60_000).unref();

  // The AI assistant studies newly completed consultations in the background.
  startAiLearning();

  // Finish in-flight requests, then close the database, when the host stops the process.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down.`);
    closeRealtime();
    stopAiLearning();
    server.close(async () => {
      await stopJobLock();
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
};

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
  recordError({ source: "server", error: reason, where: "unhandledRejection" });
});

// A crash that nothing caught: report it, then let the host restart the process.
process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
  recordError({ source: "server", error, where: "uncaughtException" });
  sendAlert({ key: "crash", subject: "The API crashed and is restarting", lines: [error?.message || String(error)] })
    .finally(() => setTimeout(() => process.exit(1), 1000).unref());
});

startServer().catch((error) => {
  console.error("API startup failed:", error.message);
  sendAlert({ key: "startup", subject: "The API could not start", lines: [error.message] });
  process.exitCode = 1;
});
