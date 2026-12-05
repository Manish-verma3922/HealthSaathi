import express from "express";
import {
  createRepeatOrder, deleteRepeatOrder, listRepeatOrders, reorderRepeatOrder, updateRepeatOrder,
} from "../controllers/repeatOrder.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", listRepeatOrders);
router.post("/", createRepeatOrder);
router.patch("/:planId", updateRepeatOrder);
router.delete("/:planId", deleteRepeatOrder);
router.post("/:planId/reorder", reorderRepeatOrder);

export default router;
