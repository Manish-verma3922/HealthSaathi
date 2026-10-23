import express from "express";
import rateLimit from "express-rate-limit";
import { getPlaceForCoordinates, searchLocations } from "../controllers/location.controller.js";

const router = express.Router();
// Lookups go to a shared free service, so each visitor gets a modest allowance.
router.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many location lookups. Please wait a minute and try again." },
}));
router.get("/reverse", getPlaceForCoordinates);
router.get("/search", searchLocations);

export default router;
