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
