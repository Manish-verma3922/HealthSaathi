import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.routes.js";
import catalogueRoutes from "./routes/catalogue.routes.js";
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
app.use(express.json({ limit: "1mb" }));
app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.API_RATE_LIMIT || 600),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down and try again shortly." },
}));

app.get("/api/health", (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  return res.status(connected ? 200 : 503).json({
    status: connected ? "ok" : "starting",
    database: connected ? "connected" : "disconnected",
  });
});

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
app.use((_req, res) => res.status(404).json({ message: "API route not found." }));
app.use(errorHandler);

export default app;
