import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { api, setTokenRefresher, setUnauthorizedHandler } from "@/api/client";
import { setRealtimeToken } from "@/realtime/socket";
import { unregisterPush } from "@/notifications/pushNotifications";
import { stopBackgroundSharing } from "@/location/backgroundLocation";
import { AuthContext } from "./authStore";

// The tokens live in the phone's encrypted keystore. The user is cached next to them
// (without the photo, which can be large) so the app opens instantly, even offline.
// The access token lasts ~15 minutes; the refresh token (30 days) renews it.
const TOKEN_KEY = "healthSaathi.token";
const REFRESH_KEY = "healthSaathi.refreshToken";
const USER_KEY = "healthSaathi.user";
const SESSION_ENDED = "Your session has expired. Please sign in again.";

const cacheableUser = (user) => {
  if (!user) return null;
  const { profileImage: _photo, ...rest } = user;
  return rest;
};

const readStoredAuth = async () => {
  try {
    const [token, refreshToken, userJson] = await Promise.all([
      SecureStore.getItemAsync(TOKEN_KEY),
      SecureStore.getItemAsync(REFRESH_KEY),
      SecureStore.getItemAsync(USER_KEY),
    ]);
    const user = userJson ? JSON.parse(userJson) : null;
    return token && user ? { token, refreshToken: refreshToken || null, user } : null;
  } catch {
    return null;
  }
};

const writeStoredAuth = async (auth) => {
  try {
    if (!auth) {
      await Promise.all([
        SecureStore.deleteItemAsync(TOKEN_KEY),
        SecureStore.deleteItemAsync(REFRESH_KEY),
        SecureStore.deleteItemAsync(USER_KEY),
      ]);
      return;
    }
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, auth.token),
      auth.refreshToken ? SecureStore.setItemAsync(REFRESH_KEY, auth.refreshToken) : SecureStore.deleteItemAsync(REFRESH_KEY),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(cacheableUser(auth.user))),
    ]);
  } catch {
    // The session still works until the app is closed.
  }
};

export const AuthProvider = ({ children }) => {
  const [auth, setAuth] = useState(null);
  // True until the saved session has been read, so the splash screen stays up meanwhile.
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const authRef = useRef(null);
  const refreshing = useRef(null);

  const saveAuth = useCallback((nextAuth) => {
    authRef.current = nextAuth;
    setAuth(nextAuth);
    setAuthError("");
    writeStoredAuth(nextAuth);
  }, []);

  // Clears the session on this phone only (the server has already ended it, or will).
  const clearSession = useCallback((message = "") => {
    // Stop this phone getting the account's push notifications (uses the token before it's cleared).
    unregisterPush(authRef.current?.token);
    // And stop sharing a rider / ambulance location.
    stopBackgroundSharing();
    authRef.current = null;
    setAuth(null);
    setAuthError(message);
    writeStoredAuth(null);
  }, []);

  const logout = useCallback((message = "") => {
    const refreshToken = authRef.current?.refreshToken;
    if (refreshToken) api.post("/auth/logout", { refreshToken }).catch(() => {});
    clearSession(message);
  }, [clearSession]);

  useEffect(() => {
    let cancelled = false;
    readStoredAuth().then((saved) => {
      if (cancelled) return;
      authRef.current = saved;
      setAuth(saved);
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Any API call that still gets a 401 after trying to renew the token means the session is over.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (authRef.current) clearSession(SESSION_ENDED);
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Swaps the refresh token for a new access token; requests failing together share one refresh.
  const refreshAccessToken = useCallback(async (failedToken) => {
    const current = authRef.current;
    if (!current?.refreshToken) return null;
    if (current.token !== failedToken) return current.token;
    if (!refreshing.current) {
      refreshing.current = (async () => {
        try {
          const result = await api.post("/auth/refresh", { refreshToken: current.refreshToken });
          saveAuth({ token: result.token, refreshToken: result.refreshToken, user: result.user ?? current.user });
          return result.token;
        } catch (error) {
          if (error.status === 401) clearSession(SESSION_ENDED);
          return null;
        } finally {
          refreshing.current = null;
        }
      })();
    }
    return refreshing.current;
  }, [clearSession, saveAuth]);

  useEffect(() => {
    setTokenRefresher(refreshAccessToken);
    return () => setTokenRefresher(null);
  }, [refreshAccessToken]);

  const login = useCallback(async ({ identity, password }) => {
    const value = identity.trim();
    const identityKey = value.includes("@") ? "email" : "mobile";
    const result = await api.post("/auth/login", { [identityKey]: value, password });
    saveAuth({ token: result.token, refreshToken: result.refreshToken, user: result.user });
    return result.user;
  }, [saveAuth]);

  // Admins sign in with their email, password and secret admin access code, then usually a
  // code emailed to them. Returns { otpRequired, challenge, message } when that code is needed.
  const adminLogin = useCallback(async ({ email, password, accessCode }) => {
    const result = await api.post("/auth/admin/login", { email: email.trim(), password, accessCode: accessCode.trim() });
    if (result.otpRequired) return { otpRequired: true, challenge: result.challenge, message: result.message };
    saveAuth({ token: result.token, refreshToken: result.refreshToken, user: result.user });
    return { user: result.user };
  }, [saveAuth]);

  const verifyAdminLogin = useCallback(async ({ challenge, code }) => {
    const result = await api.post("/auth/admin/login/verify", { challenge, code: code.trim() });
    saveAuth({ token: result.token, refreshToken: result.refreshToken, user: result.user });
    return result.user;
  }, [saveAuth]);

  const register = useCallback(async (account) => {
    const result = await api.post("/auth/register", account);
    saveAuth({ token: result.token, refreshToken: result.refreshToken, user: result.user });
    // The token lets the register screen upload the licence straight away.
    return { user: result.user, token: result.token };
  }, [saveAuth]);

  const token = auth?.token ?? null;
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

  // Signs the account out on every phone and browser.
  const logoutEverywhere = useCallback(async () => {
    await api.post("/auth/logout-all", {}, { token: authRef.current?.token });
    clearSession();
  }, [clearSession]);

  // Permanently deletes the account (the server asks for the password).
  const deleteAccount = useCallback(async (password) => {
    const result = await api.deleteWithBody("/auth/me", { password, confirm: "DELETE" }, { token: authRef.current?.token });
    clearSession();
    return result;
  }, [clearSession]);

  // Live updates follow the signed-in account (and stop on sign-out).
  useEffect(() => {
    setRealtimeToken(token);
  }, [token]);

  // Confirm a saved session with the API so expired or revoked sessions are cleared.
  // Network errors keep the cached session, so the app still opens offline.
  const userId = user?._id;
  useEffect(() => {
    if (!userId || !authRef.current) return undefined;
    const controller = new AbortController();
    api.get("/auth/me", { token: authRef.current.token, signal: controller.signal })
      .then(({ user: fresh }) => {
        if (fresh && authRef.current?.user?._id === fresh._id) saveAuth({ ...authRef.current, user: fresh });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [userId, saveAuth]);

  const value = useMemo(() => ({
    token,
    user,
    role: user?.role ?? null,
    isLoading,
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
  }), [token, user, isLoading, authError, login, adminLogin, verifyAdminLogin, register, logout, logoutEverywhere, deleteAccount, updateUser, updateToken]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
