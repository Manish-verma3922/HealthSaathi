import express from "express";
import { listHospitals } from "../controllers/hospital.controller.js";

const router = express.Router();
router.get("/", listHospitals);

export default router;
