/** Online shops on the real migrations and Row Level Security, through the local stand-in. Production is never contacted. */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ANON_KEY, LOCAL_PASSWORD, MERCHANT, OWNER, startLocalSupabase } from "./support/local-supabase.ts";

let local: Awaited<ReturnType<typeof startLocalSupabase>>;
let owner: SupabaseClient, merchant: SupabaseClient, visitor: SupabaseClient;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [STORE, PRESS, LAMP, EURO, DRAFT, HIDDEN] = [1, 2, 3, 4, 5, 6].map(id);
const media = [{ id: "a", s: `${OWNER.id}/x/a-s.webp`, l: `${OWNER.id}/x/a-l.webp` }];

const ok = <T,>(r: { data: T; error: unknown }) => { assert.equal(r.error, null, JSON.stringify(r.error)); return r.data; };
const admin = async <T,>(sql: string) => (await local.db.query<T>(sql)).rows;
const token = async (scope: string, secondsAgo = 20) =>
  (await admin<{ t: string }>(`select i || '.' || public.checkout_signature('${scope}', i) as t from (select floor(extract(epoch from now()))::bigint - ${secondsAgo} as i) x`))[0].t;
const reset = () => admin("delete from public.orders").then(() => admin("delete from public.checkout_failures"));

type Answer = { reference?: string; total?: number; currency?: string; error?: string; ids?: string[] };
type Order = { lines: unknown; total: number; name: string; phone: string; city: string; address: string; note: string; request: string; token: string; trap: string; slug: string };
const place = async (patch: Partial<Order> = {}, client = visitor): Promise<Answer> => {
  const o = { slug: "alice-shop", lines: [{ id: PRESS, quantity: 2 }, { id: LAMP, quantity: 1 }], total: 18000, name: "Awa Ndiaye", phone: "+221 77 000 00 01", city: "Dakar", address: "Rue 10", note: "", request: crypto.randomUUID(), trap: "", ...patch };
  const r = await client.rpc("place_store_order", { p_slug: o.slug, p_lines: o.lines, p_total: o.total, p_name: o.name, p_phone: o.phone, p_city: o.city, p_address: o.address, p_note: o.note, p_request: o.request, p_token: o.token ?? (await token(`store:${o.slug}`)), p_trap: o.trap });
  return ok(r) as Answer;
};

before(async () => {
  local = await startLocalSupabase();
  const client = (headers = {}) => createClient(local.url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers } });
  const signedIn = async (email: string) => { const c = client(); assert.equal((await c.auth.signInWithPassword({ email, password: LOCAL_PASSWORD })).error, null); return c; };
  [owner, merchant, visitor] = [await signedIn(OWNER.email), await signedIn(MERCHANT.email), client()];
  ok(await owner.from("stores").insert({ id: STORE, name: "Alice shop", currency: "XOF" }));
  const product = (pid: string, name: string, price: number, over = {}) => ({ id: pid, name, slug: name.toLowerCase().replace(/[^a-z]+/g, "-"), price, currency: "XOF", category: "Home & Kitchen", target_country: "Senegal", target_language: "French", target_audience: "All", status: "active", ...over });
  for (const p of [product(PRESS, "Pressé Agrumes", 5000), product(LAMP, "Lamp", 8000, { category: "Other" }), product(EURO, "Euro mug", 9, { currency: "EUR" }), product(DRAFT, "Draft thing", 1, { status: "draft" }), product(HIDDEN, "Hidden thing", 1)]) ok(await owner.from("products").insert(p));
});
after(() => local.stop());

describe("publishing a shop", () => {
  test("needs a contact, delivery, returns and one product on sale", async () => {
    ok(await owner.from("storefronts").insert({ store_id: STORE, slug: "alice-shop" }));
    const publish = async (patch = {}) => (await owner.from("storefronts").update({ status: "published", ...patch }).eq("store_id", STORE)).error?.message;
    assert.equal(await publish(), "contact_required");
    ok(await owner.from("storefronts").update({ whatsapp: "+221 77 000 00 00" }).eq("store_id", STORE));
    assert.equal(await publish(), "delivery_required");
    ok(await owner.from("storefronts").update({ delivery_note: "Dakar, 2 days" }).eq("store_id", STORE));
    assert.equal(await publish(), "returns_required");
    ok(await owner.from("storefronts").update({ returns_note: "Refuse at the door" }).eq("store_id", STORE));
    ok(await owner.from("store_products").insert({ store_id: STORE, product_id: EURO, media }));
    assert.equal(await publish(), "product_required");
    assert.equal(ok(await visitor.rpc("public_shop", { p_slug: "alice-shop" })), null);
    for (const [product_id, position, over] of [[PRESS, 1, { featured: true }], [LAMP, 2, {}], [DRAFT, 3, {}], [HIDDEN, 4, { visible: false }]] as const) ok(await owner.from("store_products").insert({ store_id: STORE, product_id, position, media, ...over }));
    assert.equal(await publish(), undefined);
  });
  test("a product cannot be added twice, and bad settings are refused", async () => {
    assert.equal((await owner.from("store_products").insert({ store_id: STORE, product_id: PRESS })).error?.code, "23505");
    for (const bad of [{ accent: "red" }, { sections: ["reviews"] }, { slug: "Bad Slug" }, { phone: "<script>" }, { logo_path: "https://evil.example/x.png" }]) assert.ok((await owner.from("storefronts").update(bad).eq("store_id", STORE)).error, JSON.stringify(bad));
  });
});

describe("what buyers can see", () => {
  const list = async (args = {}) => ok(await visitor.rpc("public_shop_products", { p_slug: "alice-shop", ...args })) as { total: number; products: { name: string }[] };
  const names = async (args = {}) => (await list(args)).products.map((p) => p.name);
  test("only active, visible products in the shop's currency", async () => {
    assert.deepEqual(await names(), ["Pressé Agrumes", "Lamp"]);
    const shop = ok(await visitor.rpc("public_shop", { p_slug: "alice-shop" })) as Record<string, unknown>;
    assert.deepEqual([shop.name, shop.currency, shop.categories], ["Alice shop", "XOF", ["Home & Kitchen", "Other"]]);
    assert.ok(!JSON.stringify([shop, await list()]).includes("owner"));
    for (const slug of ["euro-mug", "draft-thing", "hidden-thing"]) assert.equal(ok(await visitor.rpc("public_shop_product", { p_slug: "alice-shop", p_product: slug })), null, slug);
  });
  test("search ignores accents and treats symbols as text; filters, sorting and pages work", async () => {
    assert.deepEqual(await names({ p_search: "presse" }), ["Pressé Agrumes"]);
    assert.deepEqual(await names({ p_search: "%" }), []);
    assert.deepEqual(await names({ p_category: "Other" }), ["Lamp"]);
    assert.deepEqual(await names({ p_featured: true }), ["Pressé Agrumes"]);
    assert.deepEqual(await names({ p_sort: "price_desc" }), ["Lamp", "Pressé Agrumes"]);
    const second = await list({ p_size: 1, p_page: 2 });
    assert.deepEqual([second.total, second.products[0].name], [2, "Lamp"]);
    assert.deepEqual(await names({ p_page: -5, p_size: 100000 }), ["Pressé Agrumes", "Lamp"]);
  });
  test("visitors cannot read the tables or the internal catalog", async () => {
    for (const t of ["storefronts", "store_products", "order_items"]) assert.ok((await visitor.from(t).select("*")).error, t);
    assert.ok((await visitor.rpc("shop_catalog", { p_slug: "alice-shop" })).error);
  });
  test("another merchant sees nothing and cannot sell someone else's product", async () => {
    for (const t of ["storefronts", "store_products"]) assert.equal(ok(await merchant.from(t).select("*"))!.length, 0, t);
    assert.ok((await merchant.from("storefronts").insert({ store_id: STORE, slug: "stolen" })).error);
    ok(await merchant.from("stores").insert({ id: id(90), name: "Bob" }));
    ok(await merchant.from("storefronts").insert({ store_id: id(90), slug: "bob-shop" }));
    assert.ok((await merchant.from("store_products").insert({ store_id: id(90), product_id: PRESS })).error);
  });
});

describe("ordering several products", () => {
  test("saves one order with its lines, readable only by its merchant", async () => {
    await reset();
    const answer = await place();
    assert.deepEqual([Number(answer.total), answer.currency], [18000, "XOF"]);
    const [order] = ok(await owner.from("orders").select("*"))!;
    assert.deepEqual([order.product_name, order.items, Number(order.total), order.source, order.channel, order.store_id], ["Pressé Agrumes + 1 more", 3, 18000, "checkout", "store", STORE]);
    const items = ok(await owner.from("order_items").select("*").order("position"))!;
    assert.deepEqual(items.map((i) => [i.name, Number(i.unit_price), i.quantity]), [["Pressé Agrumes", 5000, 2], ["Lamp", 8000, 1]]);
    assert.equal(ok(await merchant.from("order_items").select("*"))!.length, 0);
    assert.ok((await owner.from("order_items").insert({ order_id: order.id, owner_id: OWNER.id, name: "x", unit_price: 1, quantity: 1 })).error);
    assert.equal(ok(await owner.from("customers").select("*"))!.length, 1);
  });
  test("the merchant can change the total but not what was ordered", async () => {
    ok(await owner.from("orders").update({ total: 17000, items: 99, product_name: "Other", channel: "" }).eq("source", "checkout"));
    const [order] = ok(await owner.from("orders").select("*"))!;
    assert.deepEqual([Number(order.total), order.items, order.product_name, order.channel], [17000, 3, "Pressé Agrumes + 1 more", "store"]);
  });
  test("a different price is shown to the buyer instead of being charged", async () => {
    await reset();
    assert.deepEqual(await place({ total: 1 }), { error: "price_changed", total: 18000 });
    assert.equal(ok(await owner.from("orders").select("id"))!.length, 0);
  });
  test("sold out, hidden, foreign or unknown products are named and nothing is saved", async () => {
    ok(await owner.from("store_products").update({ sold_out: true }).eq("product_id", LAMP));
    assert.deepEqual(await place(), { error: "unavailable", ids: [LAMP] });
    ok(await owner.from("store_products").update({ sold_out: false }).eq("product_id", LAMP));
    for (const pid of [EURO, DRAFT, HIDDEN, id(999)]) assert.deepEqual((await place({ lines: [{ id: pid, quantity: 1 }], total: 1 })).ids, [pid]);
    assert.equal(ok(await owner.from("orders").select("id"))!.length, 0);
  });
  test("malformed carts are refused", async () => {
    const line = (quantity: unknown, pid: unknown = PRESS) => [{ id: pid, quantity }];
    const many = Array.from({ length: 21 }, (_, i) => ({ id: id(i + 100), quantity: 1 }));
    for (const lines of [[], {}, null, line(0), line(11), line(-1), line(1.5), line(null), line(1, "x"), [...line(1), ...line(1)], many]) assert.equal((await place({ lines })).error, "invalid_cart", JSON.stringify(lines));
  });
  test("the same order sent again is one order, even after a price change", async () => {
    await reset();
    const request = crypto.randomUUID();
    const first = await place({ request });
    await admin(`update public.products set price = 6000 where id = '${PRESS}'`);
    assert.deepEqual(await place({ request }), first);
    await admin(`update public.products set price = 5000 where id = '${PRESS}'`);
    assert.equal((await place()).reference, first.reference);
    assert.notEqual((await place({ lines: [{ id: PRESS, quantity: 1 }, { id: LAMP, quantity: 1 }], total: 13000 })).reference, first.reference);
    assert.equal(ok(await owner.from("orders").select("id"))!.length, 2);
  });
  test("deleting a product keeps past orders readable", async () => {
    await reset();
    ok(await owner.from("products").insert({ id: id(50), name: "Short lived", slug: "short-lived", price: 100, currency: "XOF", category: "Other", target_country: "Senegal", target_language: "French", target_audience: "All" }));
    ok(await owner.from("store_products").insert({ store_id: STORE, product_id: id(50), media }));
    assert.ok((await place({ lines: [{ id: id(50), quantity: 1 }], total: 100 })).reference);
    ok(await owner.from("products").delete().eq("id", id(50)));
    const [left] = ok(await owner.from("order_items").select("name,product_id"))!;
    assert.deepEqual([left.name, left.product_id], ["Short lived", null]);
  });
});

describe("both checkouts refuse the same abuse", () => {
  const landing = async (p: Partial<Order>): Promise<Answer> => ok(await visitor.rpc("place_cod_order", { p_slug: "press-offer", p_name: p.name ?? "Awa Ndiaye", p_phone: p.phone ?? "+221 77 000 00 01", p_city: p.city ?? "Dakar", p_address: p.address ?? "Rue 10", p_quantity: 1, p_note: p.note ?? "", p_request: crypto.randomUUID(), p_token: p.token ?? (await token("press-offer")), p_trap: p.trap ?? "" })) as Answer;
  before(async () => {
    ok(await owner.from("landing_pages").insert({ product_id: PRESS, store_id: STORE, slug: "press-offer", title: "Press", price: 4500, currency: "XOF", status: "published" }));
  });
  test("with the same answers", async () => {
    await reset();
    const cases: [Partial<Order>, string][] = [
      [{ trap: "bot" }, "rejected"], [{ token: "nonsense" }, "expired"], [{ name: "A" }, "invalid_name"], [{ phone: "111111111" }, "invalid_phone"], [{ phone: "call me" }, "invalid_phone"],
      [{ city: " " }, "invalid_city"], [{ address: "x" }, "invalid_address"], [{ note: "n".repeat(501) }, "invalid_note"],
    ];
    for (const [patch, error] of cases) { assert.equal((await place(patch)).error, error, `shop ${error}`); assert.equal((await landing(patch)).error, error, `landing ${error}`); }
    for (const [seconds, error] of [[1, "too_fast"], [90000, "expired"]] as const) {
      assert.equal((await place({ token: await token("store:alice-shop", seconds) })).error, error);
      assert.equal((await landing({ token: await token("press-offer", seconds) })).error, error);
    }
  });
  test("a form signed for one checkout does not work on the other", async () => {
    assert.equal((await place({ token: await token("alice-shop") })).error, "expired");
    assert.equal((await landing({ token: await token("store:press-offer") })).error, "expired");
  });
  test("one phone is limited per hour in each, and per day across both", async () => {
    await reset();
    for (const a of ["a", "b", "c"]) { assert.ok((await place({ address: `Street ${a}` })).reference); assert.ok((await landing({ address: `Street ${a}` })).reference); }
    assert.equal((await place({ address: "Street d" })).error, "too_many_orders");
    await admin("update public.orders set created_at = now() - interval '2 hours'");
    for (const a of ["e", "f"]) assert.ok((await place({ address: `Street ${a}` })).reference);
    assert.equal((await place({ address: "Street g" })).error, "too_many_orders");
    assert.equal((await landing({ address: "Street g" })).error, "too_many_orders");
  });
  test("a network that keeps failing is blocked, others are not", async () => {
    await reset();
    const from = (ip: string) => createClient(local.url, ANON_KEY, { auth: { persistSession: false }, global: { headers: { "cf-connecting-ip": ip } } });
    for (let i = 0; i < 30; i++) assert.equal((await place({ name: "A" }, from("10.0.0.1"))).error, "invalid_name");
    assert.equal((await place({}, from("10.0.0.1"))).error, "too_many_attempts");
    assert.ok((await place({}, from("10.0.0.2"))).reference);
  });
  test("suspicious orders are accepted and marked", async () => {
    await reset();
    await place({ note: "see www.example.com", phone: "0123456789", token: await token("store:alice-shop", 5) });
    assert.deepEqual(ok(await owner.from("orders").select("flags"))![0].flags.sort(), ["link_in_text", "odd_phone", "very_fast"]);
  });
});

test("an unpublished shop, or an inactive store, shows nothing and takes no order", async () => {
  await reset();
  ok(await owner.from("stores").update({ status: "inactive" }).eq("id", STORE));
  assert.equal((await place()).error, "page_unavailable");
  assert.equal(ok(await visitor.rpc("public_shop", { p_slug: "alice-shop" })), null);
  ok(await owner.from("stores").update({ status: "active" }).eq("id", STORE));
  await place();
  ok(await owner.from("storefronts").update({ status: "draft" }).eq("store_id", STORE));
  assert.equal((await place()).error, "page_unavailable");
  ok(await owner.from("stores").delete().eq("id", STORE));
  assert.equal(ok(await owner.from("storefronts").select("*"))!.length, 0);
  assert.equal(ok(await owner.from("orders").select("*"))!.length, 1, "orders outlive the store");
});
