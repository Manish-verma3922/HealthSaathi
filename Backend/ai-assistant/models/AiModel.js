import mongoose from "mongoose";

// The assistant's trained model (see services/training.js), saved so every server
// process uses the same one. `data` is gzipped JSON.
const schema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    trainedAt: { type: Date, required: true },
    stats: { type: mongoose.Schema.Types.Mixed, default: {} },
    data: { type: Buffer, required: true },
  },
  { versionKey: false },
);

export default mongoose.model("AiModel", schema);
