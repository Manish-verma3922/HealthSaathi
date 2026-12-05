// Lets the website be installed like an app (Android / desktop Chrome, Edge).
// The browser fires `beforeinstallprompt` once it decides the site can be installed;
// we keep that event and show our own "Install app" button.
let deferredPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener(Boolean(deferredPrompt)));

export const registerServiceWorker = () => {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !import.meta.env.PROD) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
};

export const watchInstallPrompt = () => {
  if (typeof window === "undefined") return;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
};

export const canInstall = () => Boolean(deferredPrompt);

export const onInstallAvailability = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// Shows the browser's install dialog; resolves true when the person installed the app.
export const promptInstall = async () => {
  if (!deferredPrompt) return false;
  const prompt = deferredPrompt;
  deferredPrompt = null;
  notify();
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  return outcome === "accepted";
};

// iPhone Safari has no install prompt: people use Share → Add to Home Screen.
export const isIosSafari = () => {
  if (typeof navigator === "undefined") return false;
  const agent = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(agent) && /safari/i.test(agent) && !/crios|fxios|edgios/i.test(agent);
};

export const isInstalled = () =>
  typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);
