import mongoose from "mongoose";

// One chat message inside an appointment's consultation room.
// "file" messages point at the "consultation_files" GridFS bucket; "call" messages log calls.
const schema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    senderRole: { type: String, enum: ["patient", "doctor"], required: true },
    kind: { type: String, enum: ["text", "file", "call"], default: "text" },
    text: { type: String, trim: true, maxlength: 4000, default: "" },
    file: {
      fileId: mongoose.Schema.Types.ObjectId,
      fileName: { type: String, trim: true, maxlength: 200 },
      mimeType: { type: String, enum: ["application/pdf", "image/jpeg", "image/png"] },
      size: Number,
    },
    readAt: Date,
  },
  { timestamps: true },
);

schema.index({ appointment: 1, _id: 1 });

export default mongoose.model("ConsultationMessage", schema);
