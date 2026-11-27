import express from "express";
import rateLimit from "express-rate-limit";
import { submitContact } from "../controllers/contact.controller.js";
import { optionalAuth } from "../middleware/auth.js";

// A few messages per hour per network is plenty for people and stops spam floods.
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.CONTACT_RATE_LIMIT || 5),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "You have sent several messages already. Please wait a while before sending another." },
});

const router = express.Router();
router.post("/", contactLimiter, optionalAuth, submitContact);

export default router;
