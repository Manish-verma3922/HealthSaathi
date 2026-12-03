import mongoose from "mongoose";

// "Send your prescription, the pharmacy makes the cart": the patient sends a prescription photo to a
// pharmacy, the pharmacist picks the medicines from their stock and sends a quote, the patient
// accepts it and checks out as usual.
export const RX_REQUEST_STATUSES = ["requested", "quoted", "declined", "accepted", "cancelled", "expired"];

const schema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    member: { type: mongoose.Schema.Types.ObjectId, ref: "FamilyMember", default: null },
    patientName: { type: String, default: "", trim: true, maxlength: 120 },
    pharmacy: { type: mongoose.Schema.Types.ObjectId, ref: "Pharmacy", required: true, index: true },
    prescription: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription", required: true },
    note: { type: String, default: "", trim: true, maxlength: 500 },
    status: { type: String, enum: RX_REQUEST_STATUSES, default: "requested", index: true },
    items: [{
      _id: false,
      medicine: { type: mongoose.Schema.Types.ObjectId, ref: "Medicine", required: true },
      name: { type: String, required: true },
      quantity: { type: Number, required: true, min: 1, max: 20 },
      unitPrice: { type: Number, required: true, min: 0 },
    }],
    storeNote: { type: String, default: "", trim: true, maxlength: 500 },
    quotedAt: Date,
    respondedAt: Date,
  },
  { timestamps: true },
);

export default mongoose.model("RxRequest", schema);
