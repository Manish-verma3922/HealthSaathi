import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
import connectDB from "./config/db.js";
import { expireUnpaidOrders } from "./utils/payments.js";

const validateEnvironment = () => {
  const problems = [];
  if (!process.env.MONGODB_URI) problems.push("MONGODB_URI is not configured.");
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    problems.push("JWT_SECRET must be configured with at least 32 characters.");
  }
  if (process.env.NODE_ENV === "production") {
    if (!process.env.CLIENT_ORIGIN) problems.push("CLIENT_ORIGIN must list the deployed frontend origin in production.");
    if (/localhost|127\.0\.0\.1/.test(process.env.MONGODB_URI || "")) {
      problems.push("MONGODB_URI points at a local database in production.");
    }
  }
  if (problems.length) throw new Error(problems.join(" "));
};

const startServer = async () => {
  validateEnvironment();
  await connectDB();
  const port = Number(process.env.PORT || 5000);
  const server = app.listen(port, () => console.log(`Health Saathi API listening on port ${port}`));

  // Drop online orders whose payment was never finished, returning their stock.
  const expiryTimer = setInterval(() => {
    expireUnpaidOrders().catch((error) => console.error("Order expiry failed:", error.message));
  }, 60_000);
  expiryTimer.unref();

  // Finish in-flight requests, then close the database, when the host stops the process.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down.`);
    server.close(async () => {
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
});

startServer().catch((error) => {
  console.error("API startup failed:", error.message);
  process.exitCode = 1;
});
