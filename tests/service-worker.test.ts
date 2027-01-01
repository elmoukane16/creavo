import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { workerSource } from "../src/lib/worker.ts";

/** Loads public/sw.js with a stand-in for the browser, and records what it did. */
function load(windows: { url: string }[] = []) {
  const handlers: Record<string, (event: object) => void> = {};
  const done = { shown: [] as [string, { body: string; data: { url: string } }][], opened: [] as string[], moved: [] as string[] };
  const self = {
    location: { origin: "https://shop.test" },
    addEventListener: (name: string, handler: (event: object) => void) => { handlers[name] = handler; },
    registration: { showNotification: async (title: string, options: never) => { done.shown.push([title, options]); } },
    clients: {
      claim: async () => {},
      openWindow: async (url: string) => { done.opened.push(url); },
      matchAll: async () => windows.map((w) => ({ ...w, focus: async () => {}, navigate: async (url: string) => { done.moved.push(url); return {}; } })),
    },
  };
  runInNewContext(workerSource(false), { self, URL });
  const fire = async (name: string, event: object) => {
    let pending: Promise<unknown> = Promise.resolve();
    handlers[name]({ ...event, waitUntil: (p: Promise<unknown>) => { pending = p; } });
    await pending;
  };
  const click = (url: string) => fire("notificationclick", { notification: { close() {}, data: { url } } });
  return { done, fire, click };
}

test("a push shows the message, and an unreadable one still shows a notice", async () => {
  const { done, fire } = load();
  await fire("push", { data: { json: () => ({ title: "New order", body: "SF-1", url: "/orders?q=SF-1" }) } });
  await fire("push", { data: { json: () => { throw new Error("not json"); } } });
  assert.equal(done.shown[0][1].data.url, "/orders?q=SF-1");
  assert.equal(done.shown[1][0], "New order");
});

test("a click opens the order, reusing an app window but never a buyer's page", async () => {
  const none = load([{ url: "https://shop.test/p/offer" }]);
  await none.click("/orders?q=SF-1");
  assert.deepEqual(none.done.opened, ["https://shop.test/orders?q=SF-1"]);

  const app = load([{ url: "https://shop.test/products" }]);
  await app.click("/orders?q=SF-2");
  assert.deepEqual(app.done.moved, ["https://shop.test/orders?q=SF-2"]);
  assert.deepEqual(app.done.opened, []);
});

test("a click never leaves the site", async () => {
  const { done, click } = load();
  await click("https://attacker.example/x");
  assert.deepEqual(done.opened, ["https://shop.test/orders"]);
});

/** The same file, with a stand-in for the network and for the files kept on the device. */
function start({ open = [], network = "ok", aside, off = false }: { open?: string[]; network?: "ok" | "cut" | "frozen"; aside?: number; off?: boolean } = {}) {
  const handlers: Record<string, (event: object) => void> = {};
  const asked: string[] = [], dropped: string[] = [], kept = new Map<string, Response>();
  const files = { match: async (r: Request) => kept.get(r.url)?.clone(), put: async (r: Request, a: Response) => void kept.set(r.url, a), keys: async () => [...kept.keys()].map((u) => new Request(u)), delete: async (r: Request) => kept.delete(r.url) };
  const self = {
    location: { origin: "https://app.test" }, skipWaiting() {}, registration: {},
    addEventListener: (name: string, handler: (event: object) => void) => { handlers[name] = handler; },
    clients: { claim: async () => {}, matchAll: async () => open.map((url) => ({ url })) },
  };
  const world = { network };
  const fetch = (r: { url: string }) => {
    asked.push(r.url);
    if (world.network === "frozen") return new Promise(() => {});
    if (world.network === "cut") return Promise.reject(new TypeError("Failed to fetch"));
    const answer = new Response("from the network", { headers: { "content-type": "text/javascript" } });
    Object.defineProperty(answer, "type", { value: "basic" });
    return Promise.resolve(answer);
  };
  const waits: number[] = [];
  // Time passes at once, but only when the network has had its chance.
  const setTimeout = (f: () => void, ms: number) => { waits.push(ms); if (world.network === "frozen") setImmediate(f); };
  const mark = { match: async () => new Response(String(Date.now() - (aside ?? 0))) };
  const caches = { open: async (n: string) => (n === "storavid-aside" ? mark : files), has: async (n: string) => aside !== undefined && n === "storavid-aside", keys: async () => ["storavid-files-1", "storavid-files-2", "storavid-aside"], delete: async (n: string) => { dropped.push(n); return true; } };
  runInNewContext(workerSource(off), { self, URL, Response, Request, fetch, caches, Date, Math, Promise, setTimeout });
  const get = async (path: string, mode = "navigate") => {
    let answer: Promise<Response> | null = null;
    const request = new Request(new URL(path, self.location.origin));
    Object.defineProperty(request, "mode", { value: mode });
    handlers.fetch?.({ request, respondWith: (r: Promise<Response>) => { answer = r; } });
    const found = answer as Promise<Response> | null;
    return found && (await found).text();
  };
  const activate = async () => { let work: Promise<unknown> | undefined; handlers.activate({ waitUntil: (p: Promise<unknown>) => { work = p; } }); await work; return dropped; };
  return { get, asked, kept, world, waits, activate, handlers };
}
const LOGO = /window\.storavid\.show\("slow"\)|location\.reload\(\)\},0/, WAY_OUT = /window\.storavid\.show\("slow"\)<\/script>/;

test("opening the app shows the logo at once, and the real page is asked for only once", async () => {
  const app = start();
  const first = await app.get("/");
  assert.match(first!, LOGO);
  assert.doesNotMatch(first!, WAY_OUT);
  assert.doesNotMatch(first!, /<script src|<link|url\(/, "the start screen needs nothing else");
  assert.equal(await app.get("/"), "from the network");
  assert.deepEqual(app.asked, ["https://app.test/"]);
});

test("moving between pages never shows the start screen", async () => {
  assert.equal(await start({ open: ["https://app.test/"] }).get("/orders"), "from the network");
});

test("a page that never comes, or a cut network, ends with the way out, every time", async () => {
  for (const network of ["frozen", "cut"] as const) {
    const app = start({ network });
    assert.match((await app.get("/"))!, LOGO);
    assert.match((await app.get("/"))!, WAY_OUT, `${network}, after the start screen`);
    const moving = start({ network, open: ["https://app.test/"] });
    assert.match((await moving.get("/orders"))!, WAY_OUT, `${network}, between pages`);
    moving.world.network = "ok";
    assert.equal(await moving.get("/orders"), "from the network", "and it recovers");
    assert.ok(moving.waits.every((ms) => ms <= 8000) && app.waits.every((ms) => ms <= 8000));
  }
});

test("after a clean start the worker does the least for ten minutes, but a wait still ends", async () => {
  const app = start({ aside: 60_000 });
  assert.equal(await app.get("/"), "from the network");
  await app.get("/_next/static/a.js", "no-cors");
  assert.equal(app.kept.size, 0);
  assert.match((await start({ aside: 60_000, network: "frozen" }).get("/"))!, WAY_OUT);
  assert.match((await start({ aside: 11 * 60_000 }).get("/"))!, LOGO, "then all is as before");
});

test("a new version removes the files and marks of older ones, and keeps its own", async () => {
  assert.deepEqual(await start().activate(), ["storavid-files-1", "storavid-aside"]);
});

test("switched off, it touches no page and no file, removes what was kept, and still shows notifications", async () => {
  const app = start({ off: true });
  assert.equal(app.handlers.fetch, undefined);
  assert.deepEqual(await app.activate(), ["storavid-files-1", "storavid-files-2", "storavid-aside"]);
  assert.ok(app.handlers.push && app.handlers.notificationclick);
});

test("buyers' pages, sign-in links and the API are left alone", async () => {
  const app = start();
  for (const path of ["/p/lamp", "/s/shop", "/s/shop/cart", "/api/auth/me", "/auth/callback?code=x"]) assert.equal(await app.get(path), null, path);
  assert.equal(await app.get("/api/auth/me", "cors"), null);
  assert.equal(await app.get("/orders?_rsc=1", "cors"), null);
  assert.equal(await app.get("https://db.test/rest/v1/orders", "cors"), null);
});

test("only the app's own files are kept, never a page", async () => {
  const app = start({ open: ["https://app.test/"] });
  await app.get("/"); await app.get("/orders");
  assert.equal(app.kept.size, 0);
  await app.get("/_next/static/a.js", "no-cors"); await new Promise((r) => setTimeout(r));
  await app.get("/_next/static/a.js", "no-cors");
  assert.deepEqual([...app.kept.keys()], ["https://app.test/_next/static/a.js"]);
  assert.equal(app.asked.filter((u) => u.endsWith("a.js")).length, 1);
});
