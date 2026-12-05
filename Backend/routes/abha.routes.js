import express from "express";
import { getMyAbha, saveMyAbha } from "../controllers/abha.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", getMyAbha);
router.put("/", saveMyAbha);

export default router;
