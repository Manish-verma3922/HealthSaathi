import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import { Directory, File, Paths } from "expo-file-system";
import { API_BASE_URL, renewToken } from "@/api/client";

// Uploads in this app send files as data URLs inside JSON, exactly like the website.
const MAX_BYTES = 5 * 1024 * 1024;

const readAsDataUrl = async (uri) => {
  const blob = await (await fetch(uri)).blob();
  if (blob.size > MAX_BYTES) throw new Error("This file is larger than 5 MB. Choose a smaller file.");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("The file could not be read. Try another file."));
    reader.readAsDataURL(blob);
  });
};

// Lets the user pick a PDF / JPG / PNG. Resolves { fileName, data } or null if cancelled.
export const pickDocument = async () => {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/pdf", "image/jpeg", "image/png"],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  if (asset.size && asset.size > MAX_BYTES) throw new Error("This file is larger than 5 MB. Choose a smaller file.");
  return { fileName: asset.name || "document", data: await readAsDataUrl(asset.uri) };
};

// Takes a photo with the camera (e.g. of a paper prescription). Resolves { fileName, data } or null.
export const takePhoto = async () => {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new Error("Allow camera access to take a photo of your prescription.");
  const result = await ImagePicker.launchCameraAsync({ quality: 0.6, base64: true });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const data = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : await readAsDataUrl(asset.uri);
  return { fileName: `prescription-${Date.now()}.jpg`, data };
};

// Downloads a file that needs the sign-in token (receipt, prescription, report) and opens the share sheet.
export const openProtectedFile = async (path, token, fileName) => {
  const directory = new Directory(Paths.cache, "downloads");
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  const target = new File(directory, fileName.replace(/[^\w.-]+/g, "_"));
  const download = (currentToken) => File.downloadFileAsync(`${API_BASE_URL}${path}`, target, {
    headers: { Authorization: `Bearer ${currentToken}` },
    idempotent: true,
  });
  let file;
  try {
    file = await download(token);
  } catch (error) {
    // The sign-in may have expired (access tokens last ~15 minutes): renew it and try once more.
    const nextToken = await renewToken(token);
    if (!nextToken || nextToken === token) throw error;
    file = await download(nextToken);
  }
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri);
  return file.uri;
};
