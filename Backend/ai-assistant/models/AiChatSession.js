import mongoose from "mongoose";

// The assessment the assistant attached to one of its replies (all fields optional).
const assessment = new mongoose.Schema({
  stage: { type: String, enum: ["gathering", "assessment", "emergency"] },
  triage: { type: String, enum: ["emergency", "see_doctor_today", "see_doctor_soon", "self_care"] },
  emergencyReasons: [String],
  followUpQuestions: [String],
  // Quick answers the patient can tap instead of typing: symptoms to tick (in patients' words)
  // and whether to ask how long it has lasted.
  checkSymptoms: [String],
  askDuration: Boolean,
  possibleConditions: [{ _id: false, name: String, likelihood: String, why: String }],
  tests: [{ _id: false, name: String, why: String }],
  medicines: [{
    _id: false,
    name: String,
    dose: String,
    howToTake: String,
    duration: String,
    requiresPrescription: Boolean,
    caution: String,
    // In-stock products on the platform that match this medicine.
    products: [{ _id: false, id: String, name: String, price: Number, prescriptionRequired: Boolean }],
    // Cheapest brands with the same salt, from the medicine library.
    alternatives: [{ _id: false, name: String, price: Number }],
  }],
  // Medicines the patient asked about, from the medicine library.
  medicineInfo: [{
    _id: false,
    name: String,
    composition: String,
    category: String,
    uses: String,
    sideEffects: [String],
    seriousInteractions: [String],
    cheapest: [{ _id: false, name: String, price: Number }],
  }],
  // Clashes between suggested medicines and ones the patient already takes.
  interactionWarnings: [String],
  homeRemedies: [String],
  warningSigns: [String],
  specialist: String,
  doctors: [{ _id: false, id: String, name: String, specialization: String, fee: Number }],
  symptoms: [String],
  // Learned patterns from platform doctors that informed this answer.
  learnedFrom: [{ _id: false, condition: String, cases: Number, doctors: Number }],
}, { _id: false });

const message = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant"], required: true },
  text: { type: String, required: true, maxlength: 8000 },
  // local = the free Ollama model wrote the reply from the trained model's answer.
  engine: { type: String, enum: ["claude", "local", "basic", "safety"] },
  assessment: assessment,
  feedback: {
    helpful: Boolean,
    comment: { type: String, trim: true, maxlength: 500 },
    at: Date,
  },
}, { timestamps: { createdAt: true, updatedAt: false } });

const schema = new mongoose.Schema(
  {
    // Empty for visitors; they prove ownership with guestTokenHash.
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    guestTokenHash: { type: String, select: false },
    title: { type: String, trim: true, maxlength: 120, default: "New conversation" },
    // Details the patient shared about who the advice is for.
    patient: {
      // false when asking for a family member or someone else (saved profile is not used).
      forSelf: { type: Boolean, default: true },
      age: { type: Number, min: 0, max: 120 },
      gender: { type: String, enum: ["male", "female", "other", ""], default: "" },
      pregnant: { type: Boolean, default: false },
    },
    messages: { type: [message], default: [] },
    lastTriage: { type: String, enum: ["emergency", "see_doctor_today", "see_doctor_soon", "self_care", ""], default: "" },
    symptoms: [String],
    // How many messages the chat learner (chatLearner.js) has already studied.
    learnedMessages: { type: Number, default: 0 },
  },
  { timestamps: true },
);

schema.index({ updatedAt: -1 });

export default mongoose.model("AiChatSession", schema);
