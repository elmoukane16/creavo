import { test } from "node:test";
import assert from "node:assert/strict";
import { ordersCsv, summarizeOrders, filterOrders } from "../src/lib/commerce/summary.ts";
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

test("orders are filtered by status, store, date, name and phone however it is typed", () => {
  const base = { storeId: "s1", reference: "SF-1", customerName: "Awa Ndiaye", customerContact: "+221 77 000 00 01", items: 1, total: 1, currency: "XOF", status: "pending" as const, payment: "unpaid" as const, orderedOn: "2026-05-10", city: "Dakar", address: "", note: "", flags: [] as string[] };
  const list = [{ ...base, id: "1" }, { ...base, id: "2", reference: "SF-2", customerName: "Moussa", customerContact: "70 111 22 33", storeId: "s2", orderedOn: "2026-05-01", flags: ["repeat_phone"] }, { ...base, id: "3", reference: "SF-3", status: "delivered" as const, flags: ["very_fast"] }];
  const ids = (patch: object) => filterOrders(list, { q: "", status: "all", storeId: "", from: "", to: "", ...patch }).map((o) => o.id).join("");
  assert.equal(ids({}), "123");
  assert.equal(ids({ status: "new" }), "12");
  assert.equal(ids({ status: "suspicious" }), "2");
  assert.equal(ids({ status: "delivered" }), "3");
  assert.equal(ids({ storeId: "s2" }), "2");
  assert.equal(ids({ from: "2026-05-02", to: "2026-05-10" }), "13");
  assert.equal(ids({ q: "moussa" }), "2");
  assert.equal(ids({ q: "sf-3" }), "3");
  assert.equal(ids({ q: "770000001" }), "13");
  assert.equal(ids({ q: "70.111.22" }), "2");
});
