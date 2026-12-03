import mongoose from "mongoose";
import { compositionKey, parseComposition } from "../ai-assistant/services/medicineData.js";

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160, index: true },
    brand: { type: String, required: true, trim: true, maxlength: 100, index: true },
    category: { type: String, required: true, trim: true, maxlength: 100, index: true },
    price: { type: Number, required: true, min: 0, max: 1000000 },
    originalPrice: { type: Number, required: true, min: 0, max: 1000000 },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    reviews: { type: Number, min: 0, default: 0 },
    image: { type: String, default: "" },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
    stockQuantity: { type: Number, min: 0, default: 0 },
    prescriptionRequired: { type: Boolean, default: false },
    // GST slab included in the price (most medicines are 12%, some 5%; devices 18%).
    gstRate: { type: Number, enum: [0, 5, 12, 18, 28], default: 12 },
    description: { type: String, default: "", maxlength: 2000 },
    packSize: { type: String, default: "", maxlength: 100 },
    // Salt and strength, e.g. "Paracetamol (650mg)" or "Amoxycillin (500mg) + Clavulanic Acid (125mg)".
    // Medicines with the same compositionKey are the same medicine, so the cheaper one can be offered.
    composition: { type: String, default: "", trim: true, maxlength: 300 },
    compositionKey: { type: String, default: "", index: true },
    // Set once the library was searched for this listing's salt and nothing matched.
    compositionChecked: { type: Boolean, default: false },
    // The batch on the shelf. Expired stock is hidden from patients and cannot be ordered.
    batchNumber: { type: String, default: "", trim: true, maxlength: 40 },
    expiryDate: { type: Date, default: null, index: true },
    // When the store was last warned that this batch is about to expire ("30d" / "7d" / "expired").
    expiryAlert: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// Keeps compositionKey in step with what the store typed.
schema.pre("save", function setCompositionKey() {
  if (this.isModified("composition") || this.isModified("name")) this.compositionChecked = false;
  if (this.isModified("composition")) {
    this.compositionKey = this.composition ? compositionKey(parseComposition(this.composition)) : "";
  }
  if (this.isModified("expiryDate")) this.expiryAlert = "";
});

// Medicines that are not past their expiry date (or have none recorded).
export const notExpired = (now = new Date()) => ({ $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }] });

schema.virtual("inStock").get(function inStock() {
  return this.stockQuantity > 0;
});
schema.set("toJSON", { virtuals: true });

export default mongoose.model("Medicine", schema);
