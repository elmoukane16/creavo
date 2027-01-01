// Shows the start screen at once and keeps the app's own files on the device.
// It never keeps a page, an answer from the API or the database, a photo, or anything else of a merchant or a buyer.
// Every wait for a page ends by itself (PATIENCE), with a screen that offers a way out. To switch all this off: lib/worker.ts.
const FILES = "storavid-files-2";
const ASIDE = "storavid-aside";
const LIMIT = 200;
/** How long the worker does the least it can after someone needed a clean start. */
const ASIDE_TIME = 10 * 60 * 1000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  // Files of older workers, and the "step aside" mark left by someone who needed a clean start, end with the new version.
  for (const name of await caches.keys()) if (name !== FILES) await caches.delete(name);
  await self.clients.claim();
})()));

const page = (html, status) => new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY", "Content-Security-Policy": "frame-ancestors 'none'" } });

/** The page, or the way out when it fails or takes too long. */
const orWayOut = (asked, ms) => Promise.race([
  asked.catch(() => page(STUCK, 503)),
  new Promise((done) => setTimeout(() => done(page(STUCK, 503)), Math.max(0, ms))),
]);

/** After two failed tries (lib/recovery): no start screen and no kept files for a while, in case one of them was the trouble. */
async function aside() {
  try {
    const mark = await (await caches.has(ASIDE) ? (await caches.open(ASIDE)).match("/aside") : undefined);
    return !!mark && Date.now() - Number(await mark.text()) < ASIDE_TIME;
  } catch { return false; }
}

/** The real page, asked for while the start screen shows. Held in memory for a moment and handed over once. */
let coming = null;

async function openPage(event) {
  const url = event.request.url;
  if (coming && coming.url === url && Date.now() - coming.at < PATIENCE) {
    const { asked, at } = coming;
    coming = null;
    return orWayOut(asked, PATIENCE - (Date.now() - at));
  }
  coming = null;
  // Waiting still ends, even then.
  if (await aside()) return orWayOut(fetch(event.request), PATIENCE);
  // Only when the app starts: moving between pages, or a second tab, goes straight to the page.
  const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const asked = fetch(event.request);
  if (open.length) return orWayOut(asked, PATIENCE);
  asked.catch(() => {});
  coming = { url, asked, at: Date.now() };
  return page(START, 200);
}

/** These names change whenever their content does, so a kept file is never out of date. Trouble with the store never stops a file. */
async function appFile(request) {
  if (await aside()) return fetch(request);
  const files = await caches.open(FILES).catch(() => null);
  const kept = await files?.match(request).catch(() => undefined);
  if (kept) return kept;
  const answer = await fetch(request);
  if (files && answer.status === 200 && answer.type === "basic" && !/html/.test(answer.headers.get("content-type") ?? "")) {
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
