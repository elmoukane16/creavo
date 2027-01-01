import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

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
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL });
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
function start(open: string[] = []) {
  const handlers: Record<string, (event: object) => void> = {};
  const asked: string[] = [], kept = new Map<string, Response>();
  const files = { match: async (r: Request) => kept.get(r.url)?.clone(), put: async (r: Request, a: Response) => void kept.set(r.url, a), keys: async () => [...kept.keys()].map((u) => new Request(u)), delete: async (r: Request) => kept.delete(r.url) };
  const self = {
    location: { origin: "https://app.test" }, skipWaiting() {}, registration: {},
    addEventListener: (name: string, handler: (event: object) => void) => { handlers[name] = handler; },
    clients: { claim: async () => {}, matchAll: async () => open.map((url) => ({ url })) },
  };
  const fetch = async (r: { url: string }) => {
    asked.push(r.url);
    const answer = new Response("from the network");
    Object.defineProperty(answer, "type", { value: "basic" });
    return answer;
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL, Response, Request, fetch, caches: { open: async () => files, keys: async () => [], delete: async () => true }, Date, Math });
  const get = async (path: string, mode = "navigate") => {
    let answer: Promise<Response> | null = null;
    const request = Object.assign(new Request(new URL(path, self.location.origin)), {});
    Object.defineProperty(request, "mode", { value: mode });
    handlers.fetch({ request, respondWith: (r: Promise<Response>) => { answer = r; } });
    const found = answer as Promise<Response> | null;
    return found && (await found).text();
  };
  return { get, asked, kept };
}

test("opening the app shows the logo at once, and the real page is asked for only once", async () => {
  const app = start();
  const first = await app.get("/");
  assert.match(first!, /data-splash/);
  assert.doesNotMatch(first!, /<script src|<link|url\(/, "the start screen needs nothing else");
  assert.equal(await app.get("/"), "from the network");
  assert.deepEqual(app.asked, ["https://app.test/"]);
});

test("moving between pages never shows the start screen", async () => {
  assert.equal(await start(["https://app.test/"]).get("/orders"), "from the network");
});

test("buyers' pages, sign-in links and the API are left alone", async () => {
  const app = start();
  for (const path of ["/p/lamp", "/s/shop", "/s/shop/cart", "/api/auth/me", "/auth/callback?code=x"]) assert.equal(await app.get(path), null, path);
  assert.equal(await app.get("/api/auth/me", "cors"), null);
  assert.equal(await app.get("/orders?_rsc=1", "cors"), null);
  assert.equal(await app.get("https://db.test/rest/v1/orders", "cors"), null);
});

test("only the app's own files are kept, never a page", async () => {
  const app = start(["https://app.test/"]);
  await app.get("/"); await app.get("/orders");
  assert.equal(app.kept.size, 0);
  await app.get("/_next/static/a.js", "no-cors"); await new Promise((r) => setTimeout(r));
  await app.get("/_next/static/a.js", "no-cors");
  assert.deepEqual([...app.kept.keys()], ["https://app.test/_next/static/a.js"]);
  assert.equal(app.asked.filter((u) => u.endsWith("a.js")).length, 1);
});
