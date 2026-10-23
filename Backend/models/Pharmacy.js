import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    // The medical-store account that manages this pharmacy's orders.
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    phone: { type: String, default: "", trim: true, maxlength: 20 },
    ownerName: { type: String, default: "" },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, default: "" },
    stationId: { type: String, default: "", index: true },
    stationName: { type: String, default: "" },
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    distance: { type: Number, min: 0, default: 0 },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    reviews: { type: Number, min: 0, default: 0 },
    image: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default mongoose.model("Pharmacy", schema);
