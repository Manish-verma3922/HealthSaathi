import mongoose from "mongoose";

// WebRTC hand-shake messages (offer, answer, network candidates) passed between the two
// browsers of a call. They are only needed while connecting, so MongoDB deletes them after a day.
const schema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true },
    callId: { type: String, required: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["offer", "answer", "candidate"], required: true },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: Date.now, expires: 86_400 },
  },
);

schema.index({ appointment: 1, callId: 1, _id: 1 });

export default mongoose.model("CallSignal", schema);
