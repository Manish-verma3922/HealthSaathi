import express from "express";
import { addVital, deleteVital, listVitals } from "../controllers/vital.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", listVitals);
router.post("/", addVital);
router.delete("/:readingId", deleteVital);

export default router;
