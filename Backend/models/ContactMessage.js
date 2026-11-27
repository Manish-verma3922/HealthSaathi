import mongoose from "mongoose";

export const CONTACT_TOPICS = ["general", "order", "consultation", "payment", "account", "partner", "feedback", "complaint"];
export const CONTACT_STATUSES = ["open", "in_progress", "resolved"];

// A message sent through the Contact Us page; admins answer it from the admin panel.
const schema = new mongoose.Schema(
  {
    // Short code the sender can quote, e.g. "HS-7K2P9Q".
    reference: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 15, default: "" },
    topic: { type: String, enum: CONTACT_TOPICS, default: "general" },
    // An order or appointment the message is about (optional, free text).
    relatedId: { type: String, trim: true, maxlength: 40, default: "" },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: CONTACT_STATUSES, default: "open", index: true },
    // The admin's reply, emailed to the sender.
    reply: { type: String, trim: true, maxlength: 3000, default: "" },
    repliedAt: Date,
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export default mongoose.model("ContactMessage", schema);
