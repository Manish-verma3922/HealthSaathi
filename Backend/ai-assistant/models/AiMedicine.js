import mongoose from "mongoose";

// One medicine brand from the reference library (not a shop listing — see models/Medicine.js
// for products pharmacies sell). Loaded from data/compact/medicines.jsonl.gz.
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    nameKey: { type: String, required: true, unique: true },
    composition: { type: Number, ref: "AiComposition", index: true },
    price: Number,
    manufacturer: String,
    // Excellent / average / poor review percentages, when known.
    reviews: { type: [Number], default: undefined },
  },
  { versionKey: false },
);

export default mongoose.model("AiMedicine", schema);
