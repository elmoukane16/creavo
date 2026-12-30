import { test } from "node:test";
import assert from "node:assert/strict";
import { axisMax, ordersInPeriod, series, shiftDay } from "../src/lib/dashboard/series.ts";
import type { Order } from "../src/lib/commerce/types.ts";

const today = "2026-12-30";
const order = (orderedOn: string, total = 10): Order => ({
  id: orderedOn, storeId: null, reference: "", customerName: "Awa", customerContact: "", items: 1,
  total, currency: "XOF", status: "pending", payment: "unpaid", orderedOn, city: "", address: "", note: "",
});
const sum = (b: { value: number }[]) => b.reduce((a, x) => a + x.value, 0);

test("days move across months, years and leap days", () => {
  assert.equal(shiftDay("2026-01-01", -1), "2025-12-31");
  assert.equal(shiftDay("2028-02-28", 1), "2028-02-29");
});

test("a period includes both its ends, and the one before does not overlap", () => {
  const orders = ["2026-12-30", "2026-12-24", "2026-12-23", "2026-12-17", "2026-12-16", "2026-12-31"].map((d) => order(d));
  assert.deepEqual(ordersInPeriod(orders, 7, today).map((o) => o.orderedOn), ["2026-12-30", "2026-12-24"]);
  assert.deepEqual(ordersInPeriod(orders, 7, today, 1).map((o) => o.orderedOn), ["2026-12-23", "2026-12-17"]);
});

test("the bars add up to the period's total for every range", () => {
  const orders = Array.from({ length: 120 }, (_, i) => order(shiftDay(today, -i), i + 1));
  for (const days of [7, 30, 90] as const) {
    const bars = series(orders, days, today, (o) => o.total);
    assert.equal(sum(bars), ordersInPeriod(orders, days, today).reduce((a, o) => a + o.total, 0));
    assert.equal(bars.length, days === 90 ? 13 : days);
    assert.equal(bars.at(-1)?.to, today);
    assert.equal(bars[0].from, shiftDay(today, 1 - days));
  }
});

test("days without orders stay at zero", () => {
  assert.deepEqual(series([], 7, today, () => 1).map((b) => b.value), [0, 0, 0, 0, 0, 0, 0]);
});

test("the axis ends on a round even number at or above the largest value", () => {
  assert.equal(axisMax([]), 4);
  assert.equal(axisMax([5]), 6);
  assert.equal(axisMax([12]), 20);
  assert.equal(axisMax([80000]), 80000);
  assert.equal(axisMax([99]), 100);
});
