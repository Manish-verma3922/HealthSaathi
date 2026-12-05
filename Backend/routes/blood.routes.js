import express from "express";
import {
  closeRequest, countDonors, createRequest, deleteMyDonor, getMyDonor, listMyRequests, listNearbyRequests, respondToRequest, saveMyDonor,
} from "../controllers/blood.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

// Any signed-in person (patient or partner) can donate or ask for blood.
const PEOPLE = ["patient", "doctor", "medical_store", "delivery_boy", "lab_partner", "ambulance_provider", "home_care_provider"];

const router = express.Router();
router.get("/donors/count", countDonors);
router.use(requireAuth);
router.get("/donor", requireRole(...PEOPLE), getMyDonor);
router.put("/donor", requireRole(...PEOPLE), saveMyDonor);
router.delete("/donor", requireRole(...PEOPLE), deleteMyDonor);
router.get("/requests/mine", requireRole(...PEOPLE), listMyRequests);
router.get("/requests/nearby", requireRole(...PEOPLE), listNearbyRequests);
router.post("/requests", requireRole(...PEOPLE), createRequest);
router.post("/requests/:requestId/respond", requireRole(...PEOPLE), respondToRequest);
router.patch("/requests/:requestId", requireRole(...PEOPLE, "admin"), closeRequest);

export default router;
