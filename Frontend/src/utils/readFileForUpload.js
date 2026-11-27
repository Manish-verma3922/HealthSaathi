// Prepares a photo or PDF for sending as a base64 data URL.
// Big phone photos are shrunk (longest side 1600 px, JPEG) so they stay well under the 5 MB limit.
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 1600;

const readAsDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error("The file could not be read."));
  reader.readAsDataURL(blob);
});

const shrinkImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The photo could not be processed."))), "image/jpeg", 0.85);
  };
  image.onerror = () => {
    URL.revokeObjectURL(url);
    reject(new Error("This photo format is not supported. Use JPG or PNG."));
  };
  image.src = url;
});

export const readFileForUpload = async (file) => {
  if (file.type === "application/pdf") {
    if (file.size > MAX_BYTES) throw new Error("PDF files must be 5 MB or smaller.");
    return { fileName: file.name, data: await readAsDataUrl(file) };
  }
  if (!file.type.startsWith("image/")) throw new Error("Send a photo or a PDF document.");
  // Small JPG/PNG files go as they are; anything else (HEIC, WebP, large photos) becomes a JPEG.
  if (["image/jpeg", "image/png"].includes(file.type) && file.size <= 1.5 * 1024 * 1024) {
    return { fileName: file.name, data: await readAsDataUrl(file) };
  }
  const blob = await shrinkImage(file);
  if (blob.size > MAX_BYTES) throw new Error("This photo is too large to send.");
  return { fileName: file.name.replace(/\.[^.]+$/, "") + ".jpg", data: await readAsDataUrl(blob) };
};
