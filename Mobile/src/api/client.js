// Same contract as Frontend/src/api/client.js: JSON in, JSON out, Bearer token auth.
import { API_BASE_URL } from "@/config";

// Re-exported so existing imports keep working; see src/config.js for how it is chosen.
export { API_BASE_URL };

// Mobile networks can hang instead of failing, so every request gives up after this long.
const REQUEST_TIMEOUT_MS = 20_000;

export class ApiError extends Error {
  constructor(message, status, data = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    // The full error body, for extra fields such as `errors` or `retryAfterSeconds`.
    this.data = data;
  }
}

// AuthContext registers a handler so a revoked or expired session signs the user out everywhere.
let unauthorizedHandler = null;
export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

export const apiRequest = async (path, { token, signal, ...options } = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener?.("abort", abortFromCaller);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    // While developing, say which server the app tried, so network problems are easy to spot.
    const devHint = __DEV__ ? `\n(Developer: no reply from ${API_BASE_URL}. Is the phone on the same Wi-Fi and the backend running?)` : "";
    throw new ApiError(
      controller.signal.aborted
        ? `The server is taking too long to respond. Check your internet and try again.${devHint}`
        : `Can't reach Health Saathi right now. Check your internet connection and try again.${devHint}`,
      0,
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.("abort", abortFromCaller);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    // Only a request that carried a token can mean "your session ended";
    // a 401 from the login form just means wrong credentials.
    if (response.status === 401 && token) unauthorizedHandler?.(payload.message);
    const detail = Array.isArray(payload.errors) && payload.errors.length ? payload.errors.join("\n") : "";
    throw new ApiError(
      detail || payload.message || "The request could not be completed.",
      response.status,
      payload,
    );
  }
  return payload;
};

export const api = {
  get: (path, options) => apiRequest(path, options),
  post: (path, body, options = {}) =>
    apiRequest(path, { ...options, method: "POST", body: JSON.stringify(body ?? {}) }),
  put: (path, body, options = {}) =>
    apiRequest(path, { ...options, method: "PUT", body: JSON.stringify(body ?? {}) }),
  patch: (path, body, options = {}) =>
    apiRequest(path, {
      ...options,
      method: "PATCH",
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  delete: (path, options = {}) => apiRequest(path, { ...options, method: "DELETE" }),
};
