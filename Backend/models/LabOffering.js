import mongoose from "mongoose";

// One lab's price for one catalogue test. Comparing prices across labs means
// listing the offerings of a test.
const schema = new mongoose.Schema(
  {
    lab: { type: mongoose.Schema.Types.ObjectId, ref: "LabPartnerProfile", required: true, index: true },
    test: { type: mongoose.Schema.Types.ObjectId, ref: "LabTest", required: true, index: true },
    price: { type: Number, required: true, min: 0, max: 200000 },
    // Price before discount, shown struck through when higher than price.
    mrp: { type: Number, min: 0, max: 200000 },
    homeCollection: { type: Boolean, default: true },
    // The lab's own report time, if different from the catalogue's.
    reportTimeHours: { type: Number, min: 1, max: 720 },
    isAvailable: { type: Boolean, default: true },
  },
  { timestamps: true },
);

schema.index({ lab: 1, test: 1 }, { unique: true });

export default mongoose.model("LabOffering", schema);
