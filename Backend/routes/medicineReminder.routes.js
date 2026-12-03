import express from "express";
import { createReminder, deleteReminder, listReminders, logDose, updateReminder } from "../controllers/medicineReminder.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", listReminders);
router.post("/", createReminder);
router.patch("/:reminderId", updateReminder);
router.delete("/:reminderId", deleteReminder);
router.post("/:reminderId/log", logDose);

export default router;
