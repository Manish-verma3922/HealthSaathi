import mongoose from "mongoose";

// A question and answer the assistant learned from its own chats with patients (see chatLearner.js).
// It is added to the trained model only when it is "trusted" (the patient tapped 👍 on that answer)
// or an admin "approved" it, so the assistant never teaches itself an answer nobody checked.
const schema = new mongoose.Schema(
  {
    session: { type: mongoose.Schema.Types.ObjectId, ref: "AiChatSession", required: true },
    messageId: { type: mongoose.Schema.Types.ObjectId, required: true },
    // Ways patients ask it, in Hinglish and English.
    questions: { type: [String], default: [] },
    answer: { type: String, required: true, maxlength: 1500 },
    answerEn: { type: String, default: "", maxlength: 1500 },
    // The patient's vote on the answer it came from.
    helpful: Boolean,
    status: { type: String, enum: ["learning", "trusted", "approved", "rejected"], default: "learning", index: true },
    // Set when an admin approves or rejects; votes then leave status alone.
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
  },
  { timestamps: true },
);

schema.index({ session: 1, messageId: 1 }, { unique: true });

export const USABLE_LESSON_STATUSES = ["trusted", "approved"];

// Status from the patient's vote: 👍 trusted, 👎 rejected, no vote yet: learning.
export const statusFromVote = (helpful) => (helpful === true ? "trusted" : helpful === false ? "rejected" : "learning");

export default mongoose.model("AiChatLesson", schema);
