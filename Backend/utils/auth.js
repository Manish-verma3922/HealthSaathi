import jwt from "jsonwebtoken";

export const ROLES = ["patient", "doctor", "medical_store", "delivery_boy", "lab_partner", "ambulance_provider", "home_care_provider"];

// Bump when the Terms of Service or Privacy Policy change in a way users must accept again.
export const LEGAL_VERSION = "2026-11-01";

// "v" is the user’s token version; bumping it (on password change or reset)
// invalidates every token issued before, regardless of timing.
// Access tokens are short-lived; clients get a new one with their refresh token (POST /auth/refresh).
export const createAccessToken = (user) =>
  jwt.sign({ sub: user._id.toString(), v: user.tokenVersion ?? 0 }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "15m",
  });

export const validateCredentials = ({ fullName, email, mobile, password, role }) => {
  const errors = [];
  if (typeof fullName !== "string" || fullName.trim().length < 2) {
    errors.push("Full name must contain at least 2 characters.");
  }
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    errors.push("A valid email address is required.");
  }
  if (typeof mobile !== "string" || !/^\+?[0-9]{8,15}$/.test(mobile.trim())) {
    errors.push("Mobile number must contain 8 to 15 digits, with an optional leading +.");
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    errors.push("Password must be between 8 and 128 characters.");
  }
  if (!ROLES.includes(role)) {
    errors.push("A supported account role is required.");
  }
  return errors;
};
