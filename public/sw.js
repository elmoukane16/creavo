// Shows the start screen at once, keeps the app's own files on the device, and shows order notifications.
// It never keeps a page, an answer from the API or the database, a photo, or anything else of a merchant or a buyer.
const FILES = "storavid-files-1";
const LIMIT = 200;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== FILES) await caches.delete(name);
  await self.clients.claim();
})()));

// Drawn from this file, so it needs no network, no code and no session. It shows the logo and nothing else, then asks for the real page.
const START = `<!doctype html><html lang="en" style="background:#0f1524"><head><meta charset="utf-8"><title>STORAVID</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0f1524">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black"></head>
<body style="margin:0;height:100vh;height:100dvh;display:grid;place-items:center;background:#0f1524"><div data-splash role="img" aria-label="STORAVID"
style="width:80px;height:80px;border-radius:20px;display:grid;place-items:center;background:linear-gradient(135deg, #ddbb7c, #c89f5b 55%, #b68a48);color:#141b2d;font:700 40px/1 Inter,-apple-system,system-ui,sans-serif">S.</div>
<script>(function(){var k="storavid-start",t=+sessionStorage.getItem(k);sessionStorage.setItem(k,Date.now());
function go(){location.reload()}
if(Date.now()-t<5000&&navigator.serviceWorker)navigator.serviceWorker.getRegistration().then(function(r){return r&&r.unregister()}).then(go,go);
else requestAnimationFrame(function(){setTimeout(go,0)})})()</script></body></html>`;

/** The real page, asked for while the start screen shows. Held in memory for a moment and handed over once. */
let coming = null;

async function openPage(event) {
  const url = event.request.url;
  if (coming && coming.url === url && Date.now() - coming.at < 20000) {
    const page = coming.page;
    coming = null;
    return page.catch(() => fetch(event.request));
  }
  // Only when the app starts: moving between pages, or a second tab, goes straight to the page.
  const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (open.length) return fetch(event.request);
  const page = fetch(event.request);
  page.catch(() => {});
  coming = { url, page, at: Date.now() };
  return new Response(START, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY", "Content-Security-Policy": "frame-ancestors 'none'" } });
}

/** These names change whenever their content does, so a kept file is never out of date. */
async function appFile(request) {
  const files = await caches.open(FILES);
  const kept = await files.match(request);
  if (kept) return kept;
  const answer = await fetch(request);
  if (answer.status === 200 && answer.type === "basic") {
    const copy = answer.clone();
    void files.put(request, copy).then(async () => {
      const all = await files.keys();
      for (const old of all.slice(0, Math.max(0, all.length - LIMIT))) await files.delete(old);
    }).catch(() => {});
  }
  return answer;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/")) return event.respondWith(appFile(request));
  // Buyers' shops and sales pages, sign-in links and the API are left alone.
  if (request.mode === "navigate" && !/^\/(p|s|api|auth)\//.test(url.pathname)) event.respondWith(openPage(event));
});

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
