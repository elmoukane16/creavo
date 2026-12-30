import { test } from "node:test";
import assert from "node:assert/strict";
import { CLOSED_STATUSES, dialable, isClosed, NEXT_STEP, nextToCall, OPEN_TABS, paymentEffect } from "../src/lib/commerce/calling.ts";
import { ORDER_STATUSES, type Order, type OrderStatus } from "../src/lib/commerce/types.ts";

const order = (id: string, status: OrderStatus = "pending"): Order => ({
  id, storeId: null, reference: id, customerName: id, customerContact: "", items: 1, total: 1, currency: "XOF",
  status, payment: "unpaid", orderedOn: "2026-12-30", city: "", address: "", note: "",
});
const list = [order("a"), order("b", "confirmed"), order("c"), order("d", "cancelled"), order("e")];

test("the tabs cover every status exactly once", () => {
  assert.deepEqual([...OPEN_TABS, ...CLOSED_STATUSES].sort(), [...ORDER_STATUSES].sort());
  assert.deepEqual(ORDER_STATUSES.filter(isClosed), ["returned", "cancelled", "refunded"]);
});

test("calling starts with the first pending order and moves on through the list", () => {
  assert.equal(nextToCall(list)?.id, "a");
  assert.equal(nextToCall(list, "a")?.id, "c");
  assert.equal(nextToCall(list, "b")?.id, "c");
  assert.equal(nextToCall(list, "e")?.id, "a");
});

test("an unanswered buyer is not offered again until nobody else is left", () => {
  assert.equal(nextToCall(list, "c", new Set(["a"]))?.id, "e");
  assert.equal(nextToCall(list, "e", new Set(["a", "c"])), null);
  assert.equal(nextToCall(list, null, new Set(["a", "c", "e"]))?.id, "a");
});

test("there is nobody to call without pending orders", () => {
  assert.equal(nextToCall([]), null);
  assert.equal(nextToCall([order("a")], "a"), null);
  assert.equal(nextToCall([order("a", "confirmed")]), null);
});

test("each step leads to the next status, and closed orders have none", () => {
  assert.equal(NEXT_STEP.confirmed?.status, "processing");
  assert.equal(NEXT_STEP.shipped?.status, "delivered");
  assert.equal(NEXT_STEP.pending, undefined);
  for (const s of CLOSED_STATUSES) assert.equal(NEXT_STEP[s], undefined);
  assert.match(paymentEffect("delivered"), /paid/);
  assert.equal(paymentEffect("shipped"), "");
});

test("only real phone numbers can be dialled", () => {
  assert.equal(dialable("+221 77 123-45-67"), "+221771234567");
  assert.equal(dialable("awa.1234567@example.com"), "");
  assert.equal(dialable("123"), "");
  assert.equal(dialable(""), "");
});
