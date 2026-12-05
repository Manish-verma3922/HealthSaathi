import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api/client";
import { setTokenRefresher } from "../api/tokenRefresher";
import { AuthContext } from "./authStore";
import { setRealtimeToken } from "../realtime/socket";
import { disablePushOnSignOut } from "../utils/webPush";

const AUTH_STORAGE_KEY = "healthSaathiAuth";
const SESSION_ENDED = "Your session has expired. Please sign in again.";

// "Remember me" sessions live in localStorage; others end when the browser closes.
// The access token is short-lived (about 15 minutes); the refresh token renews it.
const storageFor = (remember) => (remember ? localStorage : sessionStorage);

const readAuth = () => {
  for (const [storage, remember] of [[localStorage, true], [sessionStorage, false]]) {
    try {
      const saved = JSON.parse(storage.getItem(AUTH_STORAGE_KEY) || "null");
      if (saved?.token && saved?.user) {
        return { token: saved.token, refreshToken: saved.refreshToken ?? null, user: saved.user, remember };
      }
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
  const authRef = useRef(auth);
  const refreshing = useRef(null);

  const saveAuth = useCallback((nextAuth) => {
    clearStoredAuth();
    try {
      storageFor(nextAuth.remember).setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ token: nextAuth.token, refreshToken: nextAuth.refreshToken ?? null, user: nextAuth.user }),
      );
    } catch {
      // The session still works until this tab is closed.
    }
    authRef.current = nextAuth;
    setAuth(nextAuth);
    setAuthError("");
  }, []);

  const clearAuth = useCallback((message = "") => {
    clearStoredAuth();
    authRef.current = null;
    setAuth(null);
    setAuthError(message);
  }, []);

  const logout = useCallback(() => {
    const refreshToken = authRef.current?.refreshToken;
    // This browser must not keep showing the signed-out person's health notifications.
    disablePushOnSignOut(authRef.current?.token).catch(() => {});
    // End the session on the server too (works even if the access token has expired).
    if (refreshToken) api.post("/auth/logout", { refreshToken }).catch(() => {});
    clearAuth();
  }, [clearAuth]);

  // Swaps the refresh token for a new access token. Several requests failing at once share one refresh.
  const refreshAccessToken = useCallback(async (failedToken) => {
    const current = authRef.current;
    if (!current) return null;
    if (current.token !== failedToken) return current.token; // another request already refreshed it
    if (!current.refreshToken) {
      clearAuth(SESSION_ENDED);
      return null;
    }
    if (!refreshing.current) {
      refreshing.current = (async () => {
        try {
          const result = await api.post("/auth/refresh", { refreshToken: current.refreshToken });
          saveAuth({ ...authRef.current, token: result.token, refreshToken: result.refreshToken, user: result.user ?? authRef.current.user });
          return result.token;
        } catch (error) {
          if (error.status === 409) {
            // Another tab refreshed first and saved the new tokens.
            const saved = readAuth();
            if (saved?.refreshToken && saved.refreshToken !== current.refreshToken) {
              authRef.current = saved;
              setAuth(saved);
              return saved.token;
            }
          }
          if (error.status === 401 || error.status === 409) clearAuth(SESSION_ENDED);
          return null;
        } finally {
          refreshing.current = null;
        }
      })();
    }
    return refreshing.current;
  }, [clearAuth, saveAuth]);

  useEffect(() => {
    setTokenRefresher(refreshAccessToken);
    return () => setTokenRefresher(null);
  }, [refreshAccessToken]);

  // Signing in or out in one tab updates the other open tabs.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== AUTH_STORAGE_KEY) return;
      const saved = readAuth();
      authRef.current = saved;
      setAuth(saved);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const login = useCallback(async ({ identity, password, remember = true }) => {
    const identityKey = identity.includes("@") ? "email" : "mobile";
    const result = await api.post("/auth/login", {
      [identityKey]: identity,
      password,
    });
    saveAuth({ token: result.token, refreshToken: result.refreshToken, user: result.user, remember });
    return result.user;
  }, [saveAuth]);

  // Admins sign in with their email, password and secret admin access code, then usually a
  // code emailed to them. Returns { otpRequired, challenge, message } when that code is needed.
  const adminLogin = useCallback(async ({ email, password, accessCode, remember = false }) => {
    const result = await api.post("/auth/admin/login", { email, password, accessCode });
    if (result.otpRequired) return { otpRequired: true, challenge: result.challenge, message: result.message };
    saveAuth({ token: result.token, refreshToken: result.refreshToken, user: result.user, remember });
    return { user: result.user };
  }, [saveAuth]);

  const verifyAdminLogin = useCallback(async ({ challenge, code, remember = false }) => {
    const result = await api.post("/auth/admin/login/verify", { challenge, code });
    saveAuth({ token: result.token, refreshToken: result.refreshToken, user: result.user, remember });
    return result.user;
  }, [saveAuth]);

  const register = useCallback(async (account) => {
    const result = await api.post("/auth/register", account);
    saveAuth({ token: result.token, refreshToken: result.refreshToken, user: result.user, remember: true });
    // The token lets the register page upload the licence straight away.
    return { user: result.user, token: result.token };
  }, [saveAuth]);

  const token = auth?.token ?? null;
  const remember = auth?.remember ?? true;
  const user = auth?.user ?? null;

  // Replace the cached account details after a profile change.
  const updateUser = useCallback((nextUser) => {
    if (authRef.current) saveAuth({ ...authRef.current, user: nextUser });
  }, [saveAuth]);

  // Swap in a new session, e.g. after a password change revokes the old one.
  const updateToken = useCallback((nextToken, nextRefreshToken) => {
    if (authRef.current) {
      saveAuth({ ...authRef.current, token: nextToken, refreshToken: nextRefreshToken ?? authRef.current.refreshToken });
    }
  }, [saveAuth]);

  // Signs this account out on every browser and phone.
  const logoutEverywhere = useCallback(async () => {
    await api.post("/auth/logout-all", {}, { token: authRef.current?.token });
    clearAuth();
  }, [clearAuth]);

  // Permanently deletes the account (the server asks for the password).
  const deleteAccount = useCallback(async (password) => {
    const result = await api.deleteWithBody("/auth/me", { password, confirm: "DELETE" }, { token: authRef.current?.token });
    clearAuth();
    return result;
  }, [clearAuth]);

  // Live updates follow the signed-in account (and stop on sign-out).
  useEffect(() => {
    setRealtimeToken(token);
  }, [token]);

  // Confirm a saved session with the API so expired or revoked sessions are cleared.
  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    api.get("/auth/me", { token, signal: controller.signal })
      .then(({ user: fresh }) => updateUser(fresh))
      .catch((error) => {
        if (error.status === 401) clearAuth(SESSION_ENDED);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- verify once per sign-in, not on every refresh
  }, [Boolean(token), user?._id]);

  const value = useMemo(() => ({
    token,
    user,
    remember,
    authError,
    setAuthError,
    login,
    adminLogin,
    verifyAdminLogin,
    register,
    logout,
    logoutEverywhere,
    deleteAccount,
    updateUser,
    updateToken,
  }), [token, user, remember, authError, login, adminLogin, verifyAdminLogin, register, logout, logoutEverywhere, deleteAccount, updateUser, updateToken]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
