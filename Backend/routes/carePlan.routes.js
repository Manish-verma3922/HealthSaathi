import express from "express";
import { cancelMyEnrollment, enroll, listMyEnrollments, listPlans } from "../controllers/carePlan.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.get("/", listPlans);
router.use(requireAuth, requireRole("patient"));
router.post("/enroll", enroll);
router.get("/mine", listMyEnrollments);
router.patch("/mine/:enrollmentId/cancel", cancelMyEnrollment);

export default router;
