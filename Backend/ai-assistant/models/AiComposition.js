import mongoose from "mongoose";

// One salt combination (e.g. "Paracetamol 650mg") with what it is used for, side effects
// and drug interactions — shared by every brand that contains it. Loaded from
// data/compact/compositions.jsonl.gz by scripts/importData.js.
const schema = new mongoose.Schema(
  {
    _id: Number,
    key: { type: String, required: true, unique: true },
    salts: [{ _id: false, name: String, strength: String }],
    saltKeys: { type: [String], index: true },
    category: String,
    uses: String,
    description: String,
    sideEffects: [String],
    interactions: [{ _id: false, drug: String, brands: String, severity: String }],
  },
  { versionKey: false },
);

export default mongoose.model("AiComposition", schema);
