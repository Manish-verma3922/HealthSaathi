const SUPPORTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const OUTPUT_SIZE = 256;

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This image could not be read. Try a different photo."));
    };
    image.src = url;
  });

// Crops the photo to a centred square and shrinks it to a small JPEG data URL
// so it can be stored with the account.
export const toProfileImage = async (file) => {
  if (!SUPPORTED_TYPES.includes(file.type)) {
    throw new Error("Choose a JPG, PNG or WebP photo.");
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Choose a photo smaller than 5 MB.");
  }

  const image = await loadImage(file);
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = OUTPUT_SIZE;
  canvas.height = OUTPUT_SIZE;
  canvas.getContext("2d").drawImage(
    image,
    (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    OUTPUT_SIZE,
    OUTPUT_SIZE,
  );
  return canvas.toDataURL("image/jpeg", 0.85);
};

export const avatarFor = (user) =>
  user?.profileImage ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.fullName || "User")}&background=e2e8f0&color=334155`;
