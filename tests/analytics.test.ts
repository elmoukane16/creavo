/** Sales figures: rules on plain orders, then the whole path from research to report on the real migrations. */
import "./support/app-modules.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { ANON_KEY, LOCAL_PASSWORD, OWNER, startLocalSupabase } from "./support/local-supabase.ts";
import { useClient } from "./support/test-client.ts";

const { filterSales, groupSales, ordersOverTime, periodOf, toSales, totalsOf } = await import("../src/lib/analytics/report.ts");
type O = Parameters<typeof toSales>[0][number];
let n = 0;
const order = (over: Partial<O> = {}): O => ({ id: `o${n++}`, storeId: null, reference: "", customerName: "A", customerContact: "", items: 1, total: 100, currency: "XOF", status: "pending", payment: "unpaid", orderedOn: "2027-01-01", city: "", address: "", note: "", source: "manual", channel: "", ...over });
const sources = { products: [{ id: "p1", name: "Lampe", targetCountry: "Senegal" }, { id: "p2", name: "Robe", targetCountry: "Chad" }], pages: [{ id: "g1", productId: "p2" }], lines: [] as never[] };
const ALL = { from: "", to: "", country: "", channel: "", storeId: "" };

test("currencies are never added together, and money received is only what was paid", () => {
  const t = totalsOf(toSales([
    order({ total: 1000, payment: "paid", status: "delivered" }), order({ total: 500 }), order({ total: 300, currency: "XAF", payment: "paid", status: "delivered" }),
    order({ total: 900, status: "cancelled" }), order({ total: 800, status: "returned" }), order({ total: 700, status: "refunded", payment: "refunded" }),
  ], sources));
  assert.deepEqual(t.expected, [{ currency: "XAF", amount: 300 }, { currency: "XOF", amount: 1500 }]);
  assert.deepEqual(t.paid, [{ currency: "XAF", amount: 300 }, { currency: "XOF", amount: 1000 }]);
  assert.deepEqual(t.average, [{ currency: "XAF", amount: 300 }, { currency: "XOF", amount: 750 }]);
  assert.deepEqual([t.orders, t.open, t.delivered, t.returned, t.cancelled], [6, 1, 3, 1, 1]);
  assert.equal(t.deliveryRate, 3 / 5);
  assert.equal(t.confirmationRate, 4 / 5);
});

test("a rate with nothing behind it is empty, not zero", () => {
  const t = totalsOf(toSales([order()], sources));
  assert.deepEqual([t.deliveryRate, t.confirmationRate], [null, null]);
  assert.equal(totalsOf([]).orders, 0);
});

test("buyers are counted by phone number, however it is typed", () => {
  const t = totalsOf(toSales(["+221 77 000 00 01", "221770000001", "+235 66 00 00 00", ""].map((customerContact) => order({ customerContact })), sources));
  assert.deepEqual([t.customers, t.returningCustomers], [2, 1]);
});

test("country and source come from the order's product, and are never guessed", () => {
  const sales = toSales([order({ source: "checkout", pageId: "g1" }), order({ city: "Dakar" }), order({ source: "checkout", channel: "store" }), order({ source: "checkout", pageId: null, productName: "Old" })], sources);
  assert.deepEqual(sales.map((s) => [s.country, s.channel]), [["Chad", "landing-page"], ["Not known", "manual"], ["Not known", "shop"], ["Not known", "landing-page"]]);
  assert.equal(filterSales(sales, { ...ALL, country: "Chad" }).length, 1);
  assert.equal(filterSales(sales, { ...ALL, channel: "landing-page" }).length, 2);
});

test("an order with several products counts for each, and two variants count once", () => {
  const o = order({ id: "big", channel: "store", items: 4, total: 400, status: "delivered" });
  const line = (productId: string | null, name: string, quantity: number) => ({ orderId: "big", productId, name, unitPrice: 100, quantity });
  const rows = groupSales(toSales([o], { ...sources, lines: [line("p1", "Lampe – Rouge", 1), line("p1", "Lampe – Bleu", 2), line(null, "Gone", 1)] }), "product");
  assert.deepEqual(rows.map((r) => [r.label, r.orders, r.units, r.expected[0].amount, r.deliveryRate]), [["Gone", 1, 1, 100, 1], ["Lampe", 1, 3, 300, 1]]);
});

test("an order written by hand is counted with the product it names, and a name two products share is not guessed", () => {
  const sales = toSales([order({ pageId: "g1", productName: "Robe" }), order({ productName: " robe " }), order({ productName: "Autre" })], sources);
  assert.deepEqual(groupSales(sales, "product").map((g) => [g.label, g.orders]), [["Robe", 2], ["Autre", 1]]);
  const twins = { ...sources, products: [...sources.products, { id: "p3", name: "Robe", targetCountry: "Mali" }] };
  assert.equal(groupSales(toSales([order({ productName: "Robe" })], twins), "product")[0].key, "name:robe");
});

test("periods include both ends, and quiet days are kept", () => {
  assert.deepEqual(periodOf(7, "2027-01-07"), { from: "2027-01-01", to: "2027-01-07" });
  const sales = toSales(["2026-12-31", "2027-01-01", "2027-01-07"].map((orderedOn) => order({ orderedOn })), sources);
  const inside = filterSales(sales, { ...ALL, ...periodOf(7, "2027-01-07") });
  assert.equal(inside.length, 2);
  assert.deepEqual(ordersOverTime(inside, "2027-01-01", "2027-01-07").map((b) => b.value), [1, 0, 0, 0, 0, 0, 1]);
  const long = ordersOverTime(sales, "2026-10-01", "2027-01-07");
  assert.equal(long.reduce((s, b) => s + b.value, 0), 3);
  assert.equal(long[0].from, "2026-10-01");
  assert.deepEqual(ordersOverTime([], "", ""), []);
});

test("research → product → variants → shop → order → customer → report", async (t) => {
  const local = await startLocalSupabase();
  t.after(() => local.stop());
  process.env.NEXT_PUBLIC_SUPABASE_URL = local.url;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON_KEY;
  const client = () => createClient(local.url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const owner = client(), visitor = client();
  assert.equal((await owner.auth.signInWithPassword({ email: OWNER.email, password: LOCAL_PASSWORD })).error, null);
  useClient(owner);
  const ok = <T,>(r: { data: T; error: unknown }) => { assert.equal(r.error, null, JSON.stringify(r.error)); return r.data; };
  const { newResearch } = await import("../src/lib/research/draft.ts");
  const research = await import("../src/lib/research/repository.ts");
  const { saveVariants } = await import("../src/lib/products/variants-repository.ts");
  const { loadSales } = await import("../src/lib/analytics/load.ts");
  const crm = await import("../src/lib/crm/repository.ts");
  const commerce = await import("../src/lib/commerce/repository.ts");

  const product = await research.saveToProducts(await research.addResearch({ ...newResearch("Massage gun", "Senegal"), price: 9000 }));
  ok(await owner.from("products").update({ status: "active" }).eq("id", product));
  const [small, large, store] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  await saveVariants(product, [{ id: small, color: "", size: "S", model: "", sku: "", price: null, available: true }, { id: large, color: "", size: "L", model: "", sku: "", price: 12000, available: true }]);
  ok(await owner.from("stores").insert({ id: store, name: "Dakar", currency: "XOF" }));
  ok(await owner.from("storefronts").insert({ store_id: store, slug: "dakar", phone: "+221770000000", delivery_note: "24h", returns_note: "7 days" }));
  ok(await owner.from("store_products").insert({ store_id: store, product_id: product, visible: true, media: [{ id: "a", s: "a", l: "a" }] }));
  ok(await owner.from("storefronts").update({ status: "published" }).eq("store_id", store));
  const token = (await local.db.query<{ t: string }>("select i || '.' || public.checkout_signature('store:dakar', i) as t from (select floor(extract(epoch from now()))::bigint - 20 as i) x")).rows[0].t;
  const placed = ok(await visitor.rpc("place_store_order", { p_slug: "dakar", p_lines: [{ id: small, quantity: 1 }, { id: large, quantity: 2 }], p_total: 33000, p_name: "Awa", p_phone: "+221 77 000 00 01", p_city: "Dakar", p_address: "Rue 10", p_note: "", p_request: crypto.randomUUID(), p_token: token, p_trap: "" })) as { reference: string };
  assert.ok(placed.reference);
  const [saved] = await commerce.listOrders();
  await commerce.saveOrder({ ...saved, status: "delivered", payment: "paid" });

  const { sales, stores } = await loadSales();
  assert.deepEqual(stores.map((s) => s.name), ["Dakar"]);
  const totals = totalsOf(sales);
  assert.deepEqual([totals.orders, totals.paid, totals.deliveryRate, totals.customers], [1, [{ currency: "XOF", amount: 33000 }], 1, 1]);
  assert.deepEqual(groupSales(sales, "product").map((g) => [g.key, g.label, g.orders, g.units, g.expected[0].amount]), [[product, "Massage gun", 1, 3, 33000]]);
  assert.deepEqual([groupSales(sales, "country")[0].label, groupSales(sales, "channel")[0].label, groupSales(sales, "city")[0].label], ["Senegal", "Online shop", "Dakar"]);
  const [customer] = await crm.listCrmCustomers();
  assert.equal(customer.name, "Awa");
});
