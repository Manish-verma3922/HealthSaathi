import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "@/api/client";

// Same endpoints as the website's assistant (Frontend/src/ai-assistant/api.js).
// Visitors' conversations are remembered on this phone: [{ id, guestToken, title, updatedAt, lastTriage }].
const GUEST_KEY = "healthSaathi.aiGuestSessions";
// The first app version kept one conversation under this key.
const OLD_GUEST_KEY = "healthSaathi.aiGuest";

export const readGuestSessions = async () => {
  try {
    const list = JSON.parse((await AsyncStorage.getItem(GUEST_KEY)) || "[]");
    const old = JSON.parse((await AsyncStorage.getItem(OLD_GUEST_KEY)) || "null");
    if (old?.id && !list.some((item) => item.id === old.id)) {
      list.push({ id: old.id, guestToken: old.guestToken, title: "Earlier conversation", updatedAt: new Date(0).toISOString() });
    }
    if (old) await AsyncStorage.removeItem(OLD_GUEST_KEY);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

export const writeGuestSessions = (list) => AsyncStorage.setItem(GUEST_KEY, JSON.stringify(list.slice(0, 50))).catch(() => {});

const options = (token, guestToken) => ({
  token: token ?? undefined,
  ...(guestToken && !token ? { headers: { "x-ai-guest-token": guestToken } } : {}),
});

export const aiApi = {
  status: () => api.get("/ai-assistant/status"),
  listSessions: (token) => api.get("/ai-assistant/sessions", { token }),
  createSession: (details, token) => api.post("/ai-assistant/sessions", details, { token: token ?? undefined }),
  getSession: (id, token, guestToken) => api.get(`/ai-assistant/sessions/${id}`, options(token, guestToken)),
  rename: (id, title, token, guestToken) => api.patch(`/ai-assistant/sessions/${id}`, { title }, options(token, guestToken)),
  send: (id, text, token, guestToken) => api.post(`/ai-assistant/sessions/${id}/messages`, { text }, options(token, guestToken)),
  regenerate: (id, token, guestToken) => api.post(`/ai-assistant/sessions/${id}/regenerate`, {}, options(token, guestToken)),
  feedback: (id, messageId, body, token, guestToken) =>
    api.post(`/ai-assistant/sessions/${id}/messages/${messageId}/feedback`, body, options(token, guestToken)),
  remove: (id, token, guestToken) => api.delete(`/ai-assistant/sessions/${id}`, options(token, guestToken)),
};
