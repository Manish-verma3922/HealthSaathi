// Health Saathi service worker: shows push notifications (reminders, order and
// consultation updates) even when the site is closed, and opens the right page on click.
// It also shows a friendly page when offline. (The site is not offered as an installable app.)
const OFFLINE_CACHE = "hs-offline-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(OFFLINE_CACHE).then((cache) => cache.addAll([OFFLINE_URL, "/icons/icon-192.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("hs-offline-") && name !== OFFLINE_CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

// Pages always come from the network (so nobody sees an old version); only when there is
// no connection at all is the offline page shown.
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(async () => (await caches.match(OFFLINE_URL)) ?? Response.error()));
});
self.addEventListener("push", (event) => {
  let data;
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Health Saathi", body: event.data?.text() ?? "" };
  }
  event.waitUntil(self.registration.showNotification(data.title || "Health Saathi", {
    body: data.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    data: { link: data.link || "/" },
    tag: data.link || undefined,
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data?.link || "/";
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) {
      await existing.focus();
      return existing.navigate(link);
    }
    return self.clients.openWindow(link);
  })());
});
