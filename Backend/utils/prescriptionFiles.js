import mongoose from "mongoose";

export const MAX_PRESCRIPTION_BYTES = 5 * 1024 * 1024;

// Prescriptions and consultation attachments live in separate GridFS buckets.
const bucket = (bucketName = "prescriptions") => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName });

// The file's real type from its first bytes, so a renamed file cannot pass as an image or PDF.
export const detectFileType = (buffer) => {
  if (buffer.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
};

export const saveFile = (buffer, { fileName, mimeType, ownerId }, bucketName) =>
  new Promise((resolve, reject) => {
    const upload = bucket(bucketName).openUploadStream(fileName, { contentType: mimeType, metadata: { ownerId } });
    upload.once("finish", () => resolve(upload.id));
    upload.once("error", reject);
    upload.end(buffer);
  });

export const openFile = (fileId, bucketName) => bucket(bucketName).openDownloadStream(fileId);
