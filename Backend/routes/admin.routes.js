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
import { createAdmin, listAdmins, requireOwner, resetAdminCode, setAdminActive } from "../controllers/adminAccount.controller.js";
import { getPartnerEarnings, getPlatformEarnings, recordCashDeposit, recordPayout } from "../controllers/earnings.controller.js";
import { deleteReview, listAllReviews, setReviewHidden } from "../controllers/review.controller.js";
import { approveLab, listLabs, suspendLab } from "../controllers/labAdmin.controller.js";
import { adminCreateLabTest, adminImportStarterTests, adminListLabTests, adminUpdateLabTest } from "../controllers/labTest.controller.js";
import {
  downloadAmbulanceDocument,
  listAmbulanceBookings,
  listAmbulanceProviders,
  listAmbulanceVehicles,
  resolveSafetyAlerts,
  reviewAmbulanceVehicle,
  setAmbulanceProviderApproval,
} from "../controllers/ambulanceAdmin.controller.js";
import { listContactMessages, updateContactMessage } from "../controllers/contact.controller.js";
import { listErrors, resolveError } from "../controllers/errorLog.controller.js";

const router = express.Router();
router.use(requireAuth, requireRole("admin"));

router.get("/overview", getOverview);
router.get("/errors", listErrors);
router.patch("/errors/:errorId/resolve", resolveError);
router.get("/doctors", listDoctors);
router.patch("/doctors/:doctorId/listing", setDoctorListing);
router.get("/stores", listStores);
router.post("/stores/:storeId/approve", approveStore);
router.patch("/stores/:storeId/suspend", suspendStore);
router.get("/labs", listLabs);
router.post("/labs/:labId/approve", approveLab);
router.patch("/labs/:labId/suspend", suspendLab);
router.get("/lab-tests", adminListLabTests);
router.post("/lab-tests", adminCreateLabTest);
router.post("/lab-tests/import-starter", adminImportStarterTests);
router.patch("/lab-tests/:testId", adminUpdateLabTest);
router.get("/ambulance/providers", listAmbulanceProviders);
router.patch("/ambulance/providers/:providerId/approval", setAmbulanceProviderApproval);
router.get("/ambulance/vehicles", listAmbulanceVehicles);
router.patch("/ambulance/vehicles/:vehicleId/review", reviewAmbulanceVehicle);
router.get("/ambulance/vehicles/:vehicleId/documents/:documentId", downloadAmbulanceDocument);
router.get("/ambulance/bookings", listAmbulanceBookings);
router.patch("/ambulance/bookings/:bookingId/safety/resolve", resolveSafetyAlerts);
router.get("/riders", listRiders);
router.patch("/riders/:riderId/approval", setRiderApproval);
router.get("/service-areas", listServiceAreas);
router.post("/service-areas", createServiceArea);
router.patch("/service-areas/:areaId", updateServiceArea);
router.get("/orders", listOrders);
router.get("/users", listUsers);
router.patch("/users/:userId/active", setUserActive);

router.get("/earnings", getPlatformEarnings);
router.get("/earnings/:userId", getPartnerEarnings);
router.post("/payouts", recordPayout);
router.post("/cash-deposits", recordCashDeposit);
router.get("/messages", listContactMessages);
router.patch("/messages/:messageId", updateContactMessage);
router.get("/reviews", listAllReviews);
router.patch("/reviews/:reviewId/hidden", setReviewHidden);
router.delete("/reviews/:reviewId", deleteReview);

// Only the owner admin can see and manage admin accounts.
router.get("/admins", requireOwner, listAdmins);
router.post("/admins", requireOwner, createAdmin);
router.patch("/admins/:adminId/active", requireOwner, setAdminActive);
router.post("/admins/:adminId/reset-code", requireOwner, resetAdminCode);

export default router;
