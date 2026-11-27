import express from "express";
import { getLabTest, getLabTestCategories, getLabTests } from "../controllers/labTest.controller.js";

// Public lab test catalogue: anyone can browse tests, packages and lab prices.
const router = express.Router();

router.get("/categories", getLabTestCategories);
router.get("/", getLabTests);
router.get("/:testId", getLabTest);

export default router;
