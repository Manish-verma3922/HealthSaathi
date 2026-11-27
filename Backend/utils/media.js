import crypto from "node:crypto";

// Photos are stored as data URLs. Lists send a short link instead of the whole
// image, so a page of 100 doctors stays a few KB and each photo is cached by the
// browser/phone. The "v" part changes whenever the photo changes.
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/;

const apiOrigin = (req) => {
  const configured = (process.env.PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  return configured || `${req.protocol}://${req.get("host")}`;
};

export const mediaUrl = (req, kind, id, value) => {
  if (typeof value !== "string" || !value.startsWith("data:")) return value || "";
  const version = crypto.createHash("sha1").update(value).digest("hex").slice(0, 12);
  return `${apiOrigin(req)}/api/media/${kind}/${id}?v=${version}`;
};

export const withMedia = (req, kind, field) => (item) =>
  item ? { ...item, [field]: mediaUrl(req, kind, item._id, item[field]) } : item;

export const decodeDataUrl = (value) => {
  const match = typeof value === "string" ? DATA_URL.exec(value) : null;
  return match ? { type: match[1], body: Buffer.from(match[2], "base64") } : null;
};
