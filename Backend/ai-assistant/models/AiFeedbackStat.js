import mongoose from "mongoose";

// What patients thought of the assistant's answers for one condition (from 👍 / 👎).
// The assistant reads this before answering similar questions: it copies what worked
// and avoids what patients complained about.
const schema = new mongoose.Schema(
  {
    conditionKey: { type: String, required: true, unique: true },
    condition: String,
    helpful: { type: Number, default: 0 },
    notHelpful: { type: Number, default: 0 },
    symptoms: [{ _id: false, name: String, count: Number }],
    // Recent answers patients marked helpful (anonymised, newest first).
    goodExamples: [{ _id: false, symptoms: [String], triage: String, medicines: [String], reply: String, at: Date }],
    // Recent reasons patients gave for 👎.
    complaints: [{ _id: false, comment: String, reply: String, at: Date }],
  },
  { timestamps: true },
);

export default mongoose.model("AiFeedbackStat", schema);
