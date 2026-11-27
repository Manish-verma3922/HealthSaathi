import mongoose from "mongoose";

export const LAB_TEST_CATEGORIES = [
  "blood", "diabetes", "thyroid", "liver", "kidney", "heart", "vitamin",
  "hormone", "infection", "urine", "stool", "allergy", "cancer", "other",
];
export const SAMPLE_TYPES = ["blood", "urine", "stool", "swab", "saliva", "other"];

// The master test catalogue, managed by admins. Each lab sets its own price
// for a test through LabOffering. A package (Full Body Checkup…) is a test
// with isPackage = true that lists the tests it includes.
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    // Other names patients search for: "CBC", "Hemogram"…
    aliases: [{ type: String, trim: true, maxlength: 80 }],
    category: { type: String, enum: LAB_TEST_CATEGORIES, required: true, index: true },
    description: { type: String, default: "", trim: true, maxlength: 2000 },
    sampleType: { type: String, enum: SAMPLE_TYPES, default: "blood" },
    fastingRequired: { type: Boolean, default: false },
    fastingHours: { type: Number, min: 0, max: 24, default: 0 },
    preparation: { type: String, default: "", trim: true, maxlength: 1000 },
    // Usual time from sample collection to report.
    reportTimeHours: { type: Number, min: 1, max: 720, default: 24 },
    isPackage: { type: Boolean, default: false, index: true },
    includes: [{ type: mongoose.Schema.Types.ObjectId, ref: "LabTest" }],
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

schema.index({ name: "text", aliases: "text", description: "text" });

export default mongoose.model("LabTest", schema);
