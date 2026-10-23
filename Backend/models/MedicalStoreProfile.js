import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    storeName: { type: String, required: true, trim: true, maxlength: 160 },
    drugLicenseNumber: { type: String, required: true, unique: true, trim: true },
    gstNumber: { type: String, default: "", trim: true, maxlength: 20 },
    storeAddress: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    pincode: { type: String, required: true, trim: true, match: /^\d{6}$/ },
    isListed: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default mongoose.model("MedicalStoreProfile", schema);
