import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { api, setUnauthorizedHandler } from "@/api/client";
import { setRealtimeToken } from "@/realtime/socket";
import { unregisterPush } from "@/notifications/pushNotifications";
import { stopBackgroundSharing } from "@/location/backgroundLocation";
import { AuthContext } from "./authStore";

// The token lives in the phone's encrypted keystore. The user is cached next to it
// (without the photo, which can be large) so the app opens instantly, even offline.
const TOKEN_KEY = "healthSaathi.token";
const USER_KEY = "healthSaathi.user";

const cacheableUser = (user) => {
  if (!user) return null;
  const { profileImage: _photo, ...rest } = user;
  return rest;
};

const readStoredAuth = async () => {
  try {
    const [token, userJson] = await Promise.all([
      SecureStore.getItemAsync(TOKEN_KEY),
      SecureStore.getItemAsync(USER_KEY),
    ]);
    const user = userJson ? JSON.parse(userJson) : null;
    return token && user ? { token, user } : null;
  } catch {
    return null;
  }
};

const writeStoredAuth = async (auth) => {
  try {
    if (!auth) {
      await Promise.all([SecureStore.deleteItemAsync(TOKEN_KEY), SecureStore.deleteItemAsync(USER_KEY)]);
      return;
    }
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, auth.token),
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

  const saveAuth = useCallback((nextAuth) => {
    authRef.current = nextAuth;
    setAuth(nextAuth);
    setAuthError("");
    writeStoredAuth(nextAuth);
  }, []);

  const logout = useCallback((message = "") => {
    // Stop this phone getting the account's push notifications (uses the token before it's cleared).
    unregisterPush(authRef.current?.token);
    // And stop sharing a rider / ambulance location.
    stopBackgroundSharing();
    authRef.current = null;
    setAuth(null);
    setAuthError(message);
    writeStoredAuth(null);
  }, []);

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

  // Any API call that comes back 401 with our token means the session is over.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (authRef.current) logout("Your session has expired. Please sign in again.");
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async ({ identity, password }) => {
    const value = identity.trim();
    const identityKey = value.includes("@") ? "email" : "mobile";
    const result = await api.post("/auth/login", { [identityKey]: value, password });
    saveAuth({ token: result.token, user: result.user });
    return result.user;
  }, [saveAuth]);

  // Admins sign in with their email, password and secret admin access code.
  const adminLogin = useCallback(async ({ email, password, accessCode }) => {
    const result = await api.post("/auth/admin/login", { email: email.trim(), password, accessCode: accessCode.trim() });
    saveAuth({ token: result.token, user: result.user });
    return result.user;
  }, [saveAuth]);

  const register = useCallback(async (account) => {
    const result = await api.post("/auth/register", account);
    saveAuth({ token: result.token, user: result.user });
    return result.user;
  }, [saveAuth]);

  const token = auth?.token ?? null;
  const user = auth?.user ?? null;

  // Replace the cached account details after a profile change.
  const updateUser = useCallback((nextUser) => {
    if (authRef.current) saveAuth({ token: authRef.current.token, user: nextUser });
  }, [saveAuth]);

  // Swap in a new token, e.g. after a password change revokes the old one.
  const updateToken = useCallback((nextToken) => {
    if (authRef.current) saveAuth({ token: nextToken, user: authRef.current.user });
  }, [saveAuth]);

  // Live updates follow the signed-in account (and stop on sign-out).
  useEffect(() => {
    setRealtimeToken(token);
  }, [token]);

  // Confirm a saved session with the API so expired or revoked tokens are cleared.
  // Network errors keep the cached session, so the app still opens offline.
  useEffect(() => {
    if (!token) return undefined;
    const controller = new AbortController();
    api.get("/auth/me", { token, signal: controller.signal })
      .then(({ user: fresh }) => {
        if (fresh && authRef.current?.token === token) saveAuth({ token, user: fresh });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [token, saveAuth]);

  const value = useMemo(() => ({
    token,
    user,
    role: user?.role ?? null,
    isLoading,
    authError,
    setAuthError,
    login,
    adminLogin,
    register,
    logout,
    updateUser,
    updateToken,
  }), [token, user, isLoading, authError, login, adminLogin, register, logout, updateUser, updateToken]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
