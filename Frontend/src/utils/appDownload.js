// The free Android app (built with Expo). Each new app build gets a new APK link: set
// VITE_ANDROID_APK_URL on Vercel (or change LATEST_APK below) and redeploy the website.
const LATEST_APK = "https://expo.dev/artifacts/eas/-o3_eCmpRbRiSi1rRHGOwTB308wZzuzDU39LdOlaE-A.apk";

export const ANDROID_APK_URL = import.meta.env.VITE_ANDROID_APK_URL || LATEST_APK;
export const APP_VERSION = "1.0.0";
export const APP_SIZE = "about 100 MB";

// The page people land on from the QR code: it has the download button and install steps.
export const appPageUrl = () => (typeof window === "undefined" ? "/app" : `${window.location.origin}/app`);
