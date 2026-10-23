import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", unique: true, sparse: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    profileImage: { type: String, default: "" },
    registrationNumber: { type: String, required: true, unique: true, trim: true },
    specialization: { type: String, required: true, trim: true, maxlength: 100 },
    qualification: { type: String, required: true, trim: true, maxlength: 200 },
    experience: { type: Number, required: true, min: 0, max: 80 },
    clinicName: { type: String, default: "", trim: true, maxlength: 160 },
    clinicAddress: { type: String, default: "", trim: true, maxlength: 300 },
    consultationFee: { type: Number, required: true, min: 0, max: 100000 },
    isListed: { type: Boolean, default: false },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export default mongoose.model("DoctorProfile", schema);
