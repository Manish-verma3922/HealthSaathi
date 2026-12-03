import mongoose from "mongoose";

// An offer code such as "PEHLA50", created by admins and used on medicine orders.
const schema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9]{3,20}$/ },
    description: { type: String, default: "", trim: true, maxlength: 200 },
    type: { type: String, enum: ["percent", "flat"], required: true },
    // Percent off (1–90) or rupees off.
    value: { type: Number, required: true, min: 1, max: 100000 },
    // Largest discount for a percent coupon (0 = no cap).
    maxDiscount: { type: Number, min: 0, default: 0 },
    // Smallest medicines subtotal the coupon works on.
    minOrder: { type: Number, min: 0, default: 0 },
    validFrom: { type: Date, default: null },
    validUntil: { type: Date, default: null },
    // Total uses allowed (0 = unlimited) and uses per customer.
    usageLimit: { type: Number, min: 0, default: 0 },
    perUserLimit: { type: Number, min: 1, default: 1 },
    usedCount: { type: Number, min: 0, default: 0 },
    // Only for a customer's first medicine order.
    firstOrderOnly: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export default mongoose.model("Coupon", schema);
