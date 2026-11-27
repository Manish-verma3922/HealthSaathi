import express from "express";
import { deleteReview, getMyReview, listReviews, saveReview } from "../controllers/review.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.get("/", listReviews);
router.get("/mine", requireAuth, requireRole("patient"), getMyReview);
router.put("/", requireAuth, requireRole("patient"), saveReview);
router.delete("/:reviewId", requireAuth, requireRole("patient", "admin"), deleteReview);

export default router;
