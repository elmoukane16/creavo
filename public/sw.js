// Only shows order notifications and opens them. It caches nothing.
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* show the plain notice below */ }
  event.waitUntil(self.registration.showNotification(data.title || "New order", {
    body: data.body || "Open STORAVID to see it.",
    tag: data.tag,
    icon: "/icon/192",
    data: { url: data.url || "/orders" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/orders", self.location.origin);
  const url = target.origin === self.location.origin ? target.href : self.location.origin + "/orders";
  event.waitUntil((async () => {
    // Reuse a STORAVID window this worker controls (only those can be moved); never a buyer's page.
    const open = (await self.clients.matchAll({ type: "window" })).find((c) => !new URL(c.url).pathname.startsWith("/p/"));
    if (open && (await open.navigate(url).catch(() => null))) return open.focus();
    return self.clients.openWindow(url);
  })());
});
