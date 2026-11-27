import { api } from "../api/client";

// Visitors' conversations are remembered in this browser: [{ id, guestToken, title, updatedAt }].
const GUEST_KEY = "hs_ai_guest_sessions";
const OLD_GUEST_KEY = "hs_ai_guest_session";

export const readGuestSessions = () => {
  try {
    const list = JSON.parse(localStorage.getItem(GUEST_KEY)) || [];
    // Earlier versions kept a single conversation under another key.
    const old = JSON.parse(localStorage.getItem(OLD_GUEST_KEY));
    if (old?.id && !list.some((item) => item.id === old.id)) list.push({ ...old, title: "Earlier conversation", updatedAt: new Date(0).toISOString() });
    localStorage.removeItem(OLD_GUEST_KEY);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
export const writeGuestSessions = (list) => localStorage.setItem(GUEST_KEY, JSON.stringify(list.slice(0, 50)));

const options = (token, guestToken) => ({
  token,
  ...(guestToken && !token ? { headers: { "x-ai-guest-token": guestToken } } : {}),
});

export const aiApi = {
  status: () => api.get("/ai-assistant/status"),
  listSessions: (token) => api.get("/ai-assistant/sessions", { token }),
  createSession: (details, token) => api.post("/ai-assistant/sessions", details, { token }),
  getSession: (id, token, guestToken) => api.get(`/ai-assistant/sessions/${id}`, options(token, guestToken)),
  rename: (id, title, token, guestToken) => api.patch(`/ai-assistant/sessions/${id}`, { title }, options(token, guestToken)),
  send: (id, text, token, guestToken) => api.post(`/ai-assistant/sessions/${id}/messages`, { text }, options(token, guestToken)),
  regenerate: (id, token, guestToken) => api.post(`/ai-assistant/sessions/${id}/regenerate`, {}, options(token, guestToken)),
  feedback: (id, messageId, body, token, guestToken) =>
    api.post(`/ai-assistant/sessions/${id}/messages/${messageId}/feedback`, body, options(token, guestToken)),
  remove: (id, token, guestToken) => api.delete(`/ai-assistant/sessions/${id}`, options(token, guestToken)),
  // Admin
  stats: (token) => api.get("/ai-assistant/admin/stats", { token }),
  insights: (token, status = "") => api.get(`/ai-assistant/admin/insights${status ? `?status=${status}` : ""}`, { token }),
  reviewInsight: (id, body, token) => api.patch(`/ai-assistant/admin/insights/${id}`, body, { token }),
  learnNow: (token) => api.post("/ai-assistant/admin/learn", {}, { token }),
  reviewLesson: (id, body, token) => api.patch(`/ai-assistant/admin/lessons/${id}`, body, { token }),
};
