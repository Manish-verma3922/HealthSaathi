import express from "express";
import { addFamilyMember, listFamily, removeFamilyMember, updateFamilyMember } from "../controllers/family.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", listFamily);
router.post("/", addFamilyMember);
router.patch("/:memberId", updateFamilyMember);
router.delete("/:memberId", removeFamilyMember);

export default router;
