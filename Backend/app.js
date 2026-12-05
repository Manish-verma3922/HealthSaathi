import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.routes.js";
import catalogueRoutes from "./routes/catalogue.routes.js";
import labTestRoutes from "./routes/labTest.routes.js";
import ambulanceRoutes from "./routes/ambulance.routes.js";
import labBookingRoutes from "./routes/labBooking.routes.js";
import labPartnerRoutes from "./routes/labPartner.routes.js";
import ambulanceProviderRoutes from "./routes/ambulanceProvider.routes.js";
import orderRoutes from "./routes/order.routes.js";
import appointmentRoutes from "./routes/appointment.routes.js";
import locationRoutes from "./routes/location.routes.js";
import storeRoutes from "./routes/store.routes.js";
import deliveryRoutes from "./routes/delivery.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import doctorRoutes from "./routes/doctor.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import prescriptionRoutes from "./routes/prescription.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import consultationRoutes from "./routes/consultation.routes.js";
import reviewRoutes from "./routes/review.routes.js";
import familyRoutes from "./routes/family.routes.js";
import healthRoutes from "./routes/health.routes.js";
import earningsRoutes from "./routes/earnings.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import { aiAssistantRouter } from "./ai-assistant/index.js";
import walletRoutes from "./routes/wallet.routes.js";
import medicineReminderRoutes from "./routes/medicineReminder.routes.js";
import rxRequestRoutes from "./routes/rxRequest.routes.js";
import vitalRoutes from "./routes/vital.routes.js";
import vaccinationRoutes from "./routes/vaccination.routes.js";
import homeCareRoutes from "./routes/homeCare.routes.js";
import myHealthRoutes from "./routes/myHealth.routes.js";
import repeatOrderRoutes from "./routes/repeatOrder.routes.js";
import bloodRoutes from "./routes/blood.routes.js";
import carePlanRoutes from "./routes/carePlan.routes.js";
import hospitalRoutes from "./routes/hospital.routes.js";
import abhaRoutes from "./routes/abha.routes.js";
import { getMedia } from "./controllers/media.controller.js";
import { reportClientError } from "./controllers/errorLog.controller.js";
import { optionalAuth } from "./middleware/auth.js";
import errorHandler from "./middleware/errorHandler.js";
import requestLogger from "./middleware/requestLogger.js";

const app = express();
const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim());

app.disable("x-powered-by");
// Behind a reverse proxy or load balancer, set TRUST_PROXY (e.g. 1) so rate
// limiting sees the real client IP instead of the proxy's.
if (process.env.TRUST_PROXY) {
  const hops = Number(process.env.TRUST_PROXY);
  app.set("trust proxy", Number.isInteger(hops) ? hops : process.env.TRUST_PROXY);
}
if (process.env.NODE_ENV !== "test") app.use(requestLogger);
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const error = new Error("This origin is not allowed by the API CORS policy.");
    error.status = 403;
    return callback(error);
  },
}));
// The Razorpay webhook signature covers the raw bytes, so that route skips JSON parsing.
app.use("/api/payments/razorpay/webhook", express.raw({ type: "application/json", limit: "1mb" }));
// Prescription uploads carry a base64 file of up to 5 MB.
app.use("/api/prescriptions", express.json({ limit: "8mb" }));
app.use("/api/consultations", express.json({ limit: "8mb" }));
app.use("/api/health-records/records", express.json({ limit: "8mb" }));
app.use("/api/ambulance-partner/vehicles", express.json({ limit: "8mb" }));
app.use("/api/lab-partner/bookings", express.json({ limit: "8mb" }));
app.use("/api/auth/me/license", express.json({ limit: "8mb" }));
app.use(express.json({ limit: "1mb" }));
app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.API_RATE_LIMIT || 600),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down and try again shortly." },
  // The consultation room polls often and has its own limit (see consultation.routes.js).
  // Photos are cached per link and a page can show many, so they are not counted either.
  skip: (req) => req.path.startsWith("/consultations/") || req.path.startsWith("/media/"),
}));

app.get("/api/health", (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  return res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "starting",
    database: connected ? "connected" : "disconnected",
  });
});

app.get("/api/media/:kind/:id", getMedia);
// Crash reports from the website and the app (see utils/errorLog.js).
app.post(
  "/api/client-errors",
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false }),
  optionalAuth,
  reportClientError,
);
app.use("/api/auth", authRoutes);
app.use("/api", catalogueRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/location", locationRoutes);
app.use("/api/store", storeRoutes);
app.use("/api/delivery", deliveryRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/doctor", doctorRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/prescriptions", prescriptionRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/consultations", consultationRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/family", familyRoutes);
app.use("/api/health-records", healthRoutes);
app.use("/api/earnings", earningsRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/lab-tests", labTestRoutes);
app.use("/api/ambulance", ambulanceRoutes);
app.use("/api/lab-bookings", labBookingRoutes);
app.use("/api/lab-partner", labPartnerRoutes);
app.use("/api/ambulance-partner", ambulanceProviderRoutes);
app.use("/api/ai-assistant", aiAssistantRouter);
app.use("/api/medicine-reminders", medicineReminderRoutes);
app.use("/api/rx-requests", rxRequestRoutes);
app.use("/api/vitals", vitalRoutes);
app.use("/api/vaccinations", vaccinationRoutes);
app.use("/api/home-care", homeCareRoutes);
app.use("/api/my-health", myHealthRoutes);
app.use("/api/repeat-orders", repeatOrderRoutes);
app.use("/api/blood", bloodRoutes);
app.use("/api/care-plans", carePlanRoutes);
app.use("/api/hospitals", hospitalRoutes);
app.use("/api/abha", abhaRoutes);
app.use("/api", walletRoutes);
app.use((_req, res) => res.status(404).json({ message: "API route not found." }));
app.use(errorHandler);

export default app;
