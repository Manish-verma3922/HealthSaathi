import mongoose from "mongoose";

// A circle where Health Saathi delivers: visitors outside every active area
// see an "not available at your location" message instead of stores.
// Admins can also mark a circle as blocked to stop service there.
const schema = new mongoose.Schema(
  {
    areaId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    state: { type: String, default: "", trim: true, maxlength: 100 },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    radiusKm: { type: Number, required: true, min: 1, max: 100 },
    isActive: { type: Boolean, default: true },
    // A blocked area is a no-service zone: nobody inside it is served, even
    // when the point also falls inside another active area.
    isBlocked: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default mongoose.model("ServiceArea", schema);
