import assert from "node:assert/strict";
import { test } from "node:test";
import { customersCsv, parseCsv, readCustomerCsv } from "../src/lib/crm/csv.ts";
import { customerTotals, filterCustomers, joinCustomers, parseTags, whatsappLink } from "../src/lib/crm/summary.ts";
import type { Order } from "../src/lib/commerce/types.ts";
import type { CrmCustomer } from "../src/lib/crm/types.ts";

const customer = (id: string, phone: string, extra: Partial<CrmCustomer> = {}): CrmCustomer => ({
  id, name: id, phone, email: "", city: "Dakar", address: "", tags: [], followUpOn: null, followUpNote: "", createdAt: "2026-12-01", ...extra,
});
const order = (contact: string, status: Order["status"], extra: Partial<Order> = {}): Order => ({
  id: Math.random().toString(), storeId: null, reference: "r", customerName: "n", customerContact: contact, items: 1, total: 100,
  currency: "XOF", status, payment: "unpaid", orderedOn: "2026-12-10", city: "", address: "", note: "", ...extra,
});

const rows = joinCustomers(
  [
    customer("Awa", "+221 77 100 00 01", { tags: ["vip"], followUpOn: "2026-12-30" }),
    customer("Binta", "77 200 00 02"),
    customer("Cheikh", "+221773000003"),
    customer("Dina", "+221774000004", { followUpOn: "2027-01-15" }),
  ],
  [
    order("+221771000001", "delivered", { payment: "paid", total: 5000 }),
    order("221 771 000 001", "pending", { orderedOn: "2026-12-20" }),
    order("+221771000001", "delivered", { payment: "paid", total: 20, currency: "USD" }),
    order("772000002", "returned"),
    order("+221773000003", "pending"),
    order("someone@mail.test", "delivered"),
  ],
);

test("orders reach their customer however the number was typed", () => {
  const awa = rows[0].stats;
  assert.equal(awa.orders.length, 3);
  assert.equal(awa.delivered, 2);
  assert.equal(awa.lastOrderOn, "2026-12-20");
  assert.deepEqual(awa.paid, [{ currency: "XOF", total: 5000 }, { currency: "USD", total: 20 }]);
  assert.equal(rows[1].stats.failed, 1);
});

test("segments, tags and search", () => {
  const names = (segment: Parameters<typeof filterCustomers>[1]["segment"], q = "", tag = "") =>
    filterCustomers(rows, { q, segment, tag }, "2026-12-31").map((r) => r.customer.name);
  assert.deepEqual(names("returning"), ["Awa"]);
  assert.deepEqual(names("new"), ["Binta", "Cheikh"]);
  assert.deepEqual(names("risk"), ["Binta"]);
  assert.deepEqual(names("none"), ["Dina"]);
  assert.deepEqual(names("due"), ["Awa"]);
  assert.deepEqual(names("all", "", "vip"), ["Awa"]);
  assert.deepEqual(names("all", "77 300"), ["Cheikh"]);
  assert.deepEqual(customerTotals(rows, "2026-12-31"), { total: 4, new: 2, returning: 1, due: 1 });
});

test("WhatsApp only for numbers with a country code", () => {
  assert.equal(whatsappLink("+221 77 100 00 01"), "https://wa.me/221771000001");
  assert.equal(whatsappLink("00221771000001"), "https://wa.me/221771000001");
  assert.equal(whatsappLink("77 100 00 01"), null);
});

test("tags are trimmed, unique and limited", () => {
  assert.deepEqual(parseTags(" vip, Dakar ;vip|"), ["vip", "Dakar"]);
  assert.equal(parseTags(Array.from({ length: 20 }, (_, i) => `t${i}`).join(",")).length, 12);
});

test("CSV reading handles quotes, semicolons and French headers", () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","say ""hi"""\n'), [["a", "b"], ["x, y", 'say "hi"']]);
  const read = readCustomerCsv("Nom;Téléphone;Ville\nAwa;+221 77 100 00 01;Dakar\nSans numero;;Thiès\nAwa bis;221771000001;Dakar\n");
  assert.equal(read.error, null);
  assert.equal(read.customers.length, 1);
  assert.equal(read.skipped, 2);
  assert.equal(read.customers[0].city, "Dakar");
  assert.match(readCustomerCsv("ville\nDakar").error ?? "", /name column/);
});

test("the export cannot run formulas and can be read back", () => {
  const text = customersCsv(joinCustomers([customer("=HYPERLINK(1)", "+221 77 100 00 01", { tags: ["a", "b"] })], []));
  assert.match(text, /"'=HYPERLINK\(1\)"/);
  assert.match(text, /"\+221 77 100 00 01"/);
  const [back] = readCustomerCsv(text).customers;
  assert.equal(back.name, "=HYPERLINK(1)");
  assert.deepEqual(back.tags, ["a", "b"]);
});

test("the same tag in capitals is not added twice", () => {
  assert.deepEqual(parseTags("VIP, vip, Fidèle, FIDÈLE"), ["VIP", "Fidèle"]);
});
