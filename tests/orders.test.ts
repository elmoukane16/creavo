import { test } from "node:test";
import assert from "node:assert/strict";
import { ordersCsv, summarizeOrders } from "../src/lib/commerce/summary.ts";
import type { Order } from "../src/lib/commerce/types.ts";

const order = (patch: Partial<Order>): Order => ({
  id: "1", storeId: null, reference: "A-1", customerName: "Awa", customerContact: "", items: 1,
  total: 10, currency: "XOF", status: "pending", payment: "unpaid", orderedOn: "2026-12-30", city: "", address: "", note: "", ...patch,
});

test("no orders gives zeros and no revenue", () => {
  assert.deepEqual(summarizeOrders([]), { count: 0, toFulfil: 0, revenue: [] });
});

test("only paid orders count as revenue, and currencies are never added together", () => {
  const summary = summarizeOrders([
    order({ total: 10, payment: "paid" }),
    order({ total: 30, payment: "paid", status: "delivered" }),
    order({ total: 5, currency: "USD", payment: "paid", status: "processing" }),
    order({ total: 99, payment: "unpaid" }),
    order({ total: 99, payment: "refunded", status: "refunded" }),
  ]);
  assert.equal(summary.count, 5);
  assert.equal(summary.toFulfil, 3);
  assert.deepEqual(summary.revenue, [
    { currency: "XOF", total: 40, paidOrders: 2 },
    { currency: "USD", total: 5, paidOrders: 1 },
  ]);
});

test("CSV quotes values and disarms spreadsheet formulas", () => {
  const csv = ordersCsv([order({ customerName: '=HYPERLINK("x"), Awa' })], []);
  const [header, row] = csv.split("\r\n");
  assert.equal(header, "Reference,Date,Customer,Contact,City,Address,Product,Store,Items,Total,Currency,Payment,Status");
  assert.ok(row.includes(`"'=HYPERLINK(""x""), Awa"`), row);
});
