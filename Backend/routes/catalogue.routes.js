import express from "express";
import {
  getDoctors,
  getDoctor,
  getMedicines,
  getMedicine,
  getMedicineAvailability,
  getMedicineAlternatives,
  getCartAlternatives,
  getCategories,
  getPharmacies,
  getPilotStations,
} from "../controllers/catalogue.controller.js";
import { checkServiceArea, listServiceAreas } from "../controllers/serviceArea.controller.js";
import { getDoctorSlots } from "../controllers/appointment.controller.js";

const router = express.Router();

router.get("/doctors", getDoctors);
router.get("/doctors/:doctorId", getDoctor);
router.get("/doctors/:doctorId/slots", getDoctorSlots);
router.get("/medicines/categories", getCategories);
router.get("/medicines", getMedicines);
router.get("/medicines/:medicineId", getMedicine);
router.get("/medicines/:medicineId/availability", getMedicineAvailability);
router.get("/medicines/:medicineId/alternatives", getMedicineAlternatives);
router.post("/medicines/alternatives", getCartAlternatives);
router.get("/pharmacies", getPharmacies);
router.get("/pilot-stations", getPilotStations);
router.get("/service-areas", listServiceAreas);
router.get("/service-areas/check", checkServiceArea);

export default router;
