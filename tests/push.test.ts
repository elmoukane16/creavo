import assert from "node:assert/strict";
import { test } from "node:test";
import { deliver, orderMessage } from "../src/lib/server/push-delivery.ts";

const device = (id: string) => ({ id, endpoint: "https://fcm.googleapis.com/x", p256dh: "p", auth: "a" });

test("a notification carries the order number and amount, and nothing about the buyer", () => {
  const order = { reference: "SF-1A2B", total: "20000", currency: "XOF", customer_name: "Awa", customer_contact: "+221770000001", address: "Rue 10" };
  const message = orderMessage(order);
  assert.equal(message.url, "/orders?order=SF-1A2B");
  for (const secret of ["Awa", "+221770000001", "Rue 10"]) assert.ok(!JSON.stringify(message).includes(secret));
});

test("expired devices are forgotten, other failures are kept, and one failure stops no one", async () => {
  const forgotten: string[] = [];
  const result = await deliver(
    ["ok", "gone", "revoked", "busy"].map(device),
    async (s) => {
      if (s.id === "gone") throw { statusCode: 410 };
      if (s.id === "revoked") throw { statusCode: 404 };
      if (s.id === "busy") throw { statusCode: 429 };
    },
    async (id) => { forgotten.push(id); },
  );
  assert.deepEqual(result, { sent: 1, removed: 2, failed: 1 });
  assert.deepEqual(forgotten.sort(), ["gone", "revoked"]);
});
