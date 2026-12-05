import mongoose from "mongoose";

export const REVIEW_TARGETS = ["doctor", "pharmacy", "medicine", "lab", "home_care"];

// A patient's rating of a doctor they consulted, a pharmacy / medicine they received,
// a lab that tested them, or a home care service they had at home.
const schema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    targetType: { type: String, enum: REVIEW_TARGETS, required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "", trim: true, maxlength: 1000 },
    // Admins can hide abusive reviews; hidden reviews do not count towards the average.
    isHidden: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// One review per person per doctor, pharmacy or medicine (editing replaces it).
schema.index({ author: 1, targetType: 1, target: 1 }, { unique: true });
schema.index({ targetType: 1, target: 1, isHidden: 1, createdAt: -1 });

export default mongoose.model("Review", schema);
