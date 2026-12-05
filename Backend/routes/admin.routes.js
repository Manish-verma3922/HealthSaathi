import express from "express";
import {
  approveStore,
  createServiceArea,
  deleteServiceArea,
  deleteUser,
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
import { adminDownloadLicense, adminGetLicense } from "../controllers/license.controller.js";
import { listAccessLogs } from "../controllers/accessLog.controller.js";
import { listOrderIssues, resolveOrderIssue } from "../controllers/orderIssue.controller.js";
import { adminCreateCoupon, adminListCoupons, adminUpdateCoupon } from "../controllers/coupon.controller.js";
import {
  adminCreateService, adminImportStarterServices, adminListBookings, adminListProviders, adminListServices, adminSetProviderApproval,
  adminUpdateBooking, adminUpdateService,
} from "../controllers/homeCare.controller.js";

import {
  adminCreatePlan, adminImportStarterPlans, adminListEnrollments, adminListPlans, adminUpdateEnrollment, adminUpdatePlan,
} from "../controllers/carePlan.controller.js";
import { adminCreateHospital, adminDeleteHospital, adminListHospitals, adminUpdateHospital } from "../controllers/hospital.controller.js";
import { adminListRequests as adminListBloodRequests } from "../controllers/blood.controller.js";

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
router.delete("/service-areas/:areaId", deleteServiceArea);
router.get("/orders", listOrders);
router.get("/users", listUsers);
router.patch("/users/:userId/active", setUserActive);
router.delete("/users/:userId", deleteUser);
router.get("/users/:userId/license", adminGetLicense);
router.get("/users/:userId/license/file", adminDownloadLicense);
router.get("/access-logs", listAccessLogs);
router.get("/order-issues", listOrderIssues);
router.patch("/order-issues/:orderId", resolveOrderIssue);
router.get("/coupons", adminListCoupons);
router.post("/coupons", adminCreateCoupon);
router.patch("/coupons/:couponId", adminUpdateCoupon);
router.get("/home-care/services", adminListServices);
router.post("/home-care/services", adminCreateService);
router.post("/home-care/services/import-starter", adminImportStarterServices);
router.patch("/home-care/services/:serviceId", adminUpdateService);
router.get("/home-care/bookings", adminListBookings);
router.patch("/home-care/bookings/:bookingId", adminUpdateBooking);
router.get("/home-care/providers", adminListProviders);
router.patch("/home-care/providers/:providerId/approval", adminSetProviderApproval);
router.get("/care-plans", adminListPlans);
router.post("/care-plans", adminCreatePlan);
router.post("/care-plans/import-starter", adminImportStarterPlans);
router.patch("/care-plans/:planId", adminUpdatePlan);
router.get("/care-plan-enrollments", adminListEnrollments);
router.patch("/care-plan-enrollments/:enrollmentId", adminUpdateEnrollment);
router.get("/hospitals", adminListHospitals);
router.post("/hospitals", adminCreateHospital);
router.patch("/hospitals/:hospitalId", adminUpdateHospital);
router.delete("/hospitals/:hospitalId", adminDeleteHospital);
router.get("/blood-requests", adminListBloodRequests);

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
