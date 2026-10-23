import mongoose from "mongoose";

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
    description: { type: String, default: "", maxlength: 2000 },
    packSize: { type: String, default: "", maxlength: 100 },
    isActive: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

schema.virtual("inStock").get(function inStock() {
  return this.stockQuantity > 0;
});
schema.set("toJSON", { virtuals: true });

export default mongoose.model("Medicine", schema);
