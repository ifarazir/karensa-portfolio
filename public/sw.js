/* Karensa portal service worker: shows web push notifications and opens them. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Karensa";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      tag: data.tag,
      renotify: Boolean(data.tag),
      lang: data.lang,
      dir: data.dir || "auto",
      icon: "/brand/karensa-logo-512.png",
      badge: "/brand/karensa-logo-120.png",
      data: { url: data.url || "/fa/portal" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/fa/portal", self.location.origin);
  // Only open pages of this site.
  const url = target.origin === self.location.origin ? target.href : self.location.origin + "/fa/portal";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const same = windows.find((w) => w.url === url) || windows.find((w) => new URL(w.url).pathname.includes("/portal"));
      if (same) {
        await same.focus();
        if (same.url !== url && "navigate" in same) await same.navigate(url).catch(() => {});
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});

/* The browser rotated this device's subscription: subscribe again and move the stored row to the new endpoint. */
self.addEventListener("pushsubscriptionchange", (event) => {
  const old = event.oldSubscription;
  event.waitUntil(
    (async () => {
      const options = old?.options;
      if (!options?.applicationServerKey) return;
      const sub = await self.registration.pushManager.subscribe(options);
      await fetch("/api/portal/push/rotate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ oldEndpoint: old.endpoint, subscription: sub.toJSON() }),
      }).catch(() => {});
    })(),
  );
});
