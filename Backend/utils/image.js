// Profile photos arrive as small data URLs (the client resizes them before upload).
const MAX_IMAGE_LENGTH = 400_000; // ~300 KB of image data
const DATA_URL_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

// Returns an error message, or "" when the value is a usable image (or "" to remove it).
export const validateProfileImage = (value) => {
  if (value === "") return "";
  if (typeof value !== "string" || !DATA_URL_PATTERN.test(value)) {
    return "Profile photo must be a JPG, PNG or WebP image.";
  }
  if (value.length > MAX_IMAGE_LENGTH) {
    return "Profile photo is too large. Choose a smaller image.";
  }
  return "";
};

// Product photos may also be a public https:// link.
export const validateProductImage = (value) => {
  if (typeof value === "string" && /^https:\/\/\S+$/.test(value)) {
    return value.length <= 1000 ? "" : "Image link is too long.";
  }
  return validateProfileImage(value).replace("Profile photo", "Product image");
};
