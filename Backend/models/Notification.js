import mongoose from "mongoose";

// An in-app message for one user, shown under the bell in the navbar.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, required: true, maxlength: 60 },
    title: { type: String, required: true, maxlength: 160 },
    body: { type: String, default: "", maxlength: 500 },
    // Website path to open when the notification is clicked, e.g. /my-orders/<id>/track.
    link: { type: String, default: "", maxlength: 300 },
    readAt: Date,
  },
  { timestamps: true },
);

schema.index({ user: 1, createdAt: -1 });
// Old notifications are removed automatically after 90 days.
schema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export default mongoose.model("Notification", schema);
