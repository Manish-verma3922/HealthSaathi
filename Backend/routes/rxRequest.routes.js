import express from "express";
import { acceptRxQuote, cancelMyRxRequest, createRxRequest, listMyRxRequests } from "../controllers/rxRequest.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("patient"));
router.get("/", listMyRxRequests);
router.post("/", createRxRequest);
router.patch("/:requestId/cancel", cancelMyRxRequest);
router.post("/:requestId/accept", acceptRxQuote);

export default router;
