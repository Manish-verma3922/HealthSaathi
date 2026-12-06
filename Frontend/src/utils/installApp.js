// The service worker: push notifications and the offline page. The website is deliberately not
// installable as an app (no web manifest, no "Install app" button); the Android app is the app.
export const registerServiceWorker = () => {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !import.meta.env.PROD) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
};
