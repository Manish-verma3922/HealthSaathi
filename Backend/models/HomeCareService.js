import mongoose from "mongoose";

// A service our care team gives at home: nursing visit, injection, dressing, physiotherapy, elder care…
export const HOME_CARE_CATEGORIES = ["nursing", "physiotherapy", "elder_care", "mother_baby", "other"];

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: String, enum: HOME_CARE_CATEGORIES, required: true },
    description: { type: String, default: "", trim: true, maxlength: 1000 },
    // Price per visit / session.
    price: { type: Number, required: true, min: 0, max: 100000 },
    durationMinutes: { type: Number, min: 15, max: 1440, default: 60 },
    // Average patient rating and number of reviews (kept up to date by the review controller).
    rating: { type: Number, min: 0, max: 5, default: 0 },
    reviews: { type: Number, min: 0, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export default mongoose.model("HomeCareService", schema);
