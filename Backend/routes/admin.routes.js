import express from "express";
import {
  approveStore,
  createServiceArea,
  getOverview,
  listDoctors,
  listOrders,
  listRiders,
  listServiceAreas,
  listStores,
  listUsers,
  setDoctorListing,
  setRiderApproval,
  setUserActive,
  suspendStore,
  updateServiceArea,
} from "../controllers/admin.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth, requireRole("admin"));

router.get("/overview", getOverview);
router.get("/doctors", listDoctors);
router.patch("/doctors/:doctorId/listing", setDoctorListing);
router.get("/stores", listStores);
router.post("/stores/:storeId/approve", approveStore);
router.patch("/stores/:storeId/suspend", suspendStore);
router.get("/riders", listRiders);
router.patch("/riders/:riderId/approval", setRiderApproval);
router.get("/service-areas", listServiceAreas);
router.post("/service-areas", createServiceArea);
router.patch("/service-areas/:areaId", updateServiceArea);
router.get("/orders", listOrders);
router.get("/users", listUsers);
router.patch("/users/:userId/active", setUserActive);

export default router;
