import mongoose from "mongoose";

// A disease with its usual symptoms and precautions, from an open dataset.
// Loaded from data/compact/diseases.jsonl.gz.
const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    // share: how often the symptom appears with this disease in the dataset (0–1).
    symptoms: [{ _id: false, name: String, share: Number }],
    precautions: [String],
    source: String,
  },
  { versionKey: false },
);

export default mongoose.model("AiDisease", schema);
