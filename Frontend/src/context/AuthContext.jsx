import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { AuthContext } from "./authStore";
import { setRealtimeToken } from "../realtime/socket";

const AUTH_STORAGE_KEY = "healthSaathiAuth";

// "Remember me" sessions live in localStorage; others end when the browser closes.
const storageFor = (remember) => (remember ? localStorage : sessionStorage);

const readAuth = () => {
  for (const [storage, remember] of [[localStorage, true], [sessionStorage, false]]) {
    try {
      const saved = JSON.parse(storage.getItem(AUTH_STORAGE_KEY) || "null");
      if (saved?.token && saved?.user) return { token: saved.token, user: saved.user, remember };
    } catch {
      // Ignore unreadable storage and try the next one.
    }
  }
  return null;
};

const clearStoredAuth = () => {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      storage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Storage may be unavailable; there is nothing left to clear.
    }
  }
};

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(readAuth);
  const [authError, setAuthError] = useState("");

  const saveAuth = useCallback((nextAuth) => {
    clearStoredAuth();
    try {
      storageFor(nextAuth.remember).setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ token: nextAuth.token, user: nextAuth.user }),
      );
    } catch {
      // The session still works until this tab is closed.
    }
    setAuth(nextAuth);
    setAuthError("");
  }, []);

  const login = useCallback(async ({ identity, password, remember = true }) => {
    const identityKey = identity.includes("@") ? "email" : "mobile";
    const result = await api.post("/auth/login", {
      [identityKey]: identity,
      password,
    });
    saveAuth({ token: result.token, user: result.user, remember });
    return result.user;
  }, [saveAuth]);

  // Admins sign in with their email, password and secret admin access code.
  const adminLogin = useCallback(async ({ email, password, accessCode, remember = false }) => {
    const result = await api.post("/auth/admin/login", { email, password, accessCode });
    saveAuth({ token: result.token, user: result.user, remember });
    return result.user;
  }, [saveAuth]);

  const register = useCallback(async (account) => {
    const result = await api.post("/auth/register", account);
    saveAuth({ token: result.token, user: result.user, remember: true });
    return result.user;
  }, [saveAuth]);

  const logout = useCallback(() => {
    clearStoredAuth();
    setAuth(null);
    setAuthError("");
  }, []);

  const token = auth?.token ?? null;
  const remember = auth?.remember ?? true;

  // Replace the cached account details after a profile change.
  const updateUser = useCallback((user) => {
    if (token) saveAuth({ token, user, remember });
  }, [remember, saveAuth, token]);

  // Swap in a new token, e.g. after a password change revokes the old one.
  const user = auth?.user ?? null;
  const updateToken = useCallback((nextToken) => {
    if (user) saveAuth({ token: nextToken, user, remember });
  }, [user, remember, saveAuth]);

  // Live updates follow the signed-in account (and stop on sign-out).
  useEffect(() => {
    setRealtimeToken(token);
  }, [token]);

  // Confirm a saved session with the API so expired or revoked tokens are cleared.
  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    api.get("/auth/me", { token, signal: controller.signal })
      .then(({ user }) => updateUser(user))
      .catch((error) => {
        if (error.status === 401) {
          logout();
          setAuthError("Your session has expired. Please sign in again.");
        }
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- verify once per token, not on every user update
  }, [token]);

  const value = useMemo(() => ({
    token,
    user,
    authError,
    setAuthError,
    login,
    adminLogin,
    register,
    logout,
    updateUser,
    updateToken,
  }), [token, user, authError, login, adminLogin, logout, register, updateUser, updateToken]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
