// Firebase Phone Auth: Google sends the SMS and checks the code; we then hand the
// resulting ID token to our API, which confirms the number before sign-up.
// The Firebase SDK is loaded only when someone verifies a phone number.

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = () => Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

// "+919876543210" form that Firebase needs; plain 10-digit numbers are treated as Indian.
export const toE164 = (mobile) => {
  const trimmed = String(mobile || "").trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
};

const messages = {
  "auth/invalid-phone-number": "That mobile number does not look right. Check it and try again.",
  "auth/too-many-requests": "Too many attempts from this device. Please wait a while and try again.",
  "auth/quota-exceeded": "SMS limit reached for today. Please try again later.",
  "auth/invalid-verification-code": "That code is not correct. Check the SMS and try again.",
  "auth/code-expired": "This code has expired. Request a new one.",
  "auth/missing-verification-code": "Enter the 6-digit code.",
  "auth/captcha-check-failed": "The security check failed. Refresh the page and try again.",
  "auth/network-request-failed": "Network problem. Check your internet connection and try again.",
  // Set-up problems the site owner must fix in the Firebase console.
  "auth/operation-not-allowed": "Phone sign-in is not enabled in Firebase yet.",
  "auth/billing-not-enabled": "SMS sending needs billing enabled on the Firebase project.",
  "auth/unauthorized-domain": "This website address is not in Firebase's authorized domains.",
  "auth/invalid-api-key": "The Firebase configuration on this site is not valid.",
};

const readableError = (error) => new Error(messages[error?.code] || error?.message || "Phone verification failed.");

let authPromise;
const getFirebaseAuth = () => {
  authPromise ??= Promise.all([import("@firebase/app"), import("@firebase/auth")]).then(([app, auth]) => {
    const firebaseApp = app.getApps().length ? app.getApp() : app.initializeApp(config);
    return { auth: auth.getAuth(firebaseApp), sdk: auth };
  });
  return authPromise;
};

// Sends the SMS. `containerId` is an empty element for the invisible reCAPTCHA.
// Resolves with a function that checks a code and returns a Firebase ID token.
export const sendPhoneCode = async (mobile, containerId) => {
  const { auth, sdk } = await getFirebaseAuth();
  const verifier = new sdk.RecaptchaVerifier(auth, containerId, { size: "invisible" });
  try {
    const confirmation = await sdk.signInWithPhoneNumber(auth, toE164(mobile), verifier);
    return async (code) => {
      try {
        const credential = await confirmation.confirm(code);
        const idToken = await credential.user.getIdToken();
        // We only needed the proof; our own account system takes over from here.
        await sdk.signOut(auth).catch(() => {});
        return idToken;
      } catch (error) {
        throw readableError(error);
      }
    };
  } catch (error) {
    throw readableError(error);
  } finally {
    verifier.clear();
  }
};
