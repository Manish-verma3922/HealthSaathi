import { authFetch } from "../api/client";

// Opens a file that needs the sign-in token (e.g. a prescription) in a new tab.
// The tab is opened before the download starts so pop-up blockers allow it.
export const openProtectedFile = async (path, token) => {
  const tab = window.open("", "_blank");
  try {
    const response = await authFetch(path, token);
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.message || "The file could not be opened.");
    }
    const url = URL.createObjectURL(await response.blob());
    if (tab) tab.location.href = url;
    else window.location.assign(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (error) {
    tab?.close();
    throw error;
  }
};

// Shares a protected file (lab report, prescription, receipt) through the phone's share sheet,
// e.g. to WhatsApp. Where files cannot be shared (most desktops) it downloads the file instead.
// Resolves "shared", "downloaded" or "cancelled".
export const shareProtectedFile = async (path, token, { fileName, title, text }) => {
  const response = await authFetch(path, token);
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message || "The file could not be shared.");
  }
  const blob = await response.blob();
  const extension = { "application/pdf": "pdf", "image/png": "png", "image/jpeg": "jpg" }[blob.type] ?? "pdf";
  const file = new File([blob], `${fileName}.${extension}`, { type: blob.type || "application/pdf" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title, text });
      return "shared";
    } catch (error) {
      if (error.name === "AbortError") return "cancelled";
      throw error;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "downloaded";
};
