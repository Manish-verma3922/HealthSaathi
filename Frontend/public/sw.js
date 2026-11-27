// Health Saathi service worker: shows push notifications (reminders, order and
// consultation updates) even when the site is closed, and opens the right page on click.
self.addEventListener("push", (event) => {
  let data;
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Health Saathi", body: event.data?.text() ?? "" };
  }
  event.waitUntil(self.registration.showNotification(data.title || "Health Saathi", {
    body: data.body || "",
    icon: "/favicon.svg",
    badge: "/favicon.svg",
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
