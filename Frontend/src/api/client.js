import { getTokenRefresher } from "./tokenRefresher";

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status, data = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    // The full error body, for extra fields such as an id to continue with.
    this.data = data;
  }
}

// Runs `send(token)`; if the API says the token expired, refreshes it once and retries.
const withFreshToken = async (token, send) => {
  const response = await send(token);
  const tokenRefresher = getTokenRefresher();
  if (response.status !== 401 || !token || !tokenRefresher) return response;
  const nextToken = await tokenRefresher(token).catch(() => null);
  return nextToken && nextToken !== token ? send(nextToken) : response;
};

const networkError = (error) => {
  if (error.name === "AbortError") return error;
  return new ApiError("Health Saathi API is unreachable. Start the backend and check VITE_API_BASE_URL.", 0);
};

export const apiRequest = async (path, { token, ...options } = {}) => {
  let response;
  try {
    response = await withFreshToken(token, (currentToken) => fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
        ...options.headers,
      },
    }));
  } catch (error) {
    throw networkError(error);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      payload.message || "The API request could not be completed.",
      response.status,
      payload,
    );
  }
  return payload;
};

// For files (PDFs, photos) that need the sign-in token. Returns the raw Response.
export const authFetch = async (path, token, options = {}) => {
  try {
    return await withFreshToken(token, (currentToken) => fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: { ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}), ...options.headers },
    }));
  } catch (error) {
    throw networkError(error);
  }
};

export const api = {
  get: (path, options) => apiRequest(path, options),
  post: (path, body, options = {}) =>
    apiRequest(path, { ...options, method: "POST", body: JSON.stringify(body) }),
  put: (path, body, options = {}) =>
    apiRequest(path, { ...options, method: "PUT", body: JSON.stringify(body) }),
  delete: (path, options = {}) => apiRequest(path, { ...options, method: "DELETE" }),
  // DELETE with a JSON body (e.g. a password to confirm).
  deleteWithBody: (path, body, options = {}) =>
    apiRequest(path, { ...options, method: "DELETE", body: JSON.stringify(body) }),
  patch: (path, body, options = {}) =>
    apiRequest(path, {
      ...options,
      method: "PATCH",
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
};
