import { API_BASE_URL } from "../api/client";

// Opens a file that needs the sign-in token (e.g. a prescription) in a new tab.
// The tab is opened before the download starts so pop-up blockers allow it.
export const openProtectedFile = async (path, token) => {
  const tab = window.open("", "_blank");
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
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
