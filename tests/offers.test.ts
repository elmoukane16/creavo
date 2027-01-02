/** Prices per shop, variants, offers, stock and landing pages, on the real migrations. Production is never contacted. */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { marginOf, offerPrice, percentPrice, pricingProblem, reductionOf, repriced, switchMode, variantPrice, type Rule } from "../src/lib/pricing/engine.ts";
import { ANON_KEY, LOCAL_PASSWORD, MERCHANT, OWNER, startLocalSupabase } from "./support/local-supabase.ts";

let local: Awaited<ReturnType<typeof startLocalSupabase>>;
let owner: SupabaseClient, merchant: SupabaseClient, visitor: SupabaseClient;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [CI, MA, SERUM, GEL, SUN, MILK, V30, V50, V100, FACE, BODY, PAGE, OLD] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map(id);
const media = [{ id: "a", s: `${OWNER.id}/x/a-s.webp`, l: `${OWNER.id}/x/a-l.webp`, edge: "#f2ece1", fade: "all" }, { id: "b", s: `${OWNER.id}/x/b-s.webp`, l: `${OWNER.id}/x/b-l.webp` }];
const ok = <T,>(r: { data: T; error: unknown }) => { assert.equal(r.error, null, JSON.stringify(r.error)); return r.data; };
const admin = async <T,>(sql: string, values: unknown[] = []) => (await local.db.query<T>(sql, values)).rows;
type Line = { id: string; quantity: number; offer?: string; host?: string };
/* eslint-disable @typescript-eslint/no-explicit-any */
const call = async (name: string, args: object, who = visitor): Promise<any> => ok(await who.rpc(name, args));
const quote = (lines: Line[], slug = "pousse-ci") => call("public_shop_quote", { p_slug: slug, p_lines: lines });
const token = async (slug: string) => (await admin<{ t: string }>(`select i || '.' || public.checkout_signature($1, i) as t from (select floor(extract(epoch from now()))::bigint - 20 as i) x`, [`store:${slug}`]))[0].t;
let phone = 1000000;
const place = async (lines: Line[], total: number, over: Record<string, unknown> = {}, slug = "pousse-ci") => call("place_store_order", {
  p_slug: slug, p_lines: lines, p_total: total, p_name: "Awa Koné", p_phone: `+225 07 0${++phone}`, p_city: "Abidjan", p_address: "Cocody", p_note: "", p_request: crypto.randomUUID(), p_token: await token(slug), p_trap: "", ...over });
const price = (product: string, pricing: object, over = {}) => owner.from("store_products").update({ pricing, ...over }).eq("store_id", CI).eq("product_id", product);
const QUANTITY = { on: true, tiers: [{ quantity: 2, mode: "manual", price: 21000 }, { quantity: 3, mode: "percent", percent: 15 }] };
const SERUM_PRICING = {
  rounding: 100, cost: 3500, other: 6500, variants: { [V50]: { mode: "percent", percent: 40 }, [V100]: { mode: "manual", price: 25000 } }, quantity: QUANTITY,
  addon: { on: true, product: GEL, mode: "manual", price: 6500 }, after: { on: true, product: SUN, mode: "percent", percent: 25 }, also: { on: true, products: [MILK, GEL] },
};

before(async () => {
  local = await startLocalSupabase();
  const client = () => createClient(local.url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const signedIn = async (email: string) => { const c = client(); assert.equal((await c.auth.signInWithPassword({ email, password: LOCAL_PASSWORD })).error, null); return c; };
  [owner, merchant, visitor] = [await signedIn(OWNER.email), await signedIn(MERCHANT.email), client()];
  ok(await owner.from("stores").insert([{ id: CI, name: "Pousse", currency: "XOF", country: "Côte d'Ivoire" }, { id: MA, name: "Pousse Maroc", currency: "MAD", country: "Morocco" }]));
  const product = (pid: string, name: string, amount: number) => ({ id: pid, name, slug: name.toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "-"), price: amount, currency: "XOF", category: "Beauty & Personal Care", target_country: "Côte d'Ivoire", target_language: "French", target_audience: "All", marketing_tone: "Friendly", status: "active" });
  for (const p of [product(SERUM, "Serum", 12000), product(GEL, "Gel", 8500), product(SUN, "Solaire", 8000), product(MILK, "Lait", 7500)]) ok(await owner.from("products").insert(p));
  const variant = (vid: string, pid: string, size: string, over = {}) => ({ id: vid, product_id: pid, size, color: "", model: "", ...over });
  for (const v of [variant(V30, SERUM, "30 ml", { stock: 5, image_id: "b" }), variant(V50, SERUM, "50 ml"), variant(V100, SERUM, "100 ml", { stock: 0 }), variant(FACE, SUN, "Visage"), variant(BODY, SUN, "Corps")]) ok(await owner.from("product_variants").insert(v));
  const front = { phone: "0700000000", delivery_note: "48 h", returns_note: "À la porte", theme: "pousse" };
  ok(await owner.from("storefronts").insert([{ store_id: CI, slug: "pousse-ci", ...front }, { store_id: MA, slug: "pousse-ma", ...front }]));
  for (const product_id of [SERUM, GEL, SUN, MILK]) ok(await owner.from("store_products").insert({ store_id: CI, product_id, media }));
  ok(await price(SERUM, SERUM_PRICING));
  ok(await owner.from("storefronts").update({ status: "published" }).eq("store_id", CI));
});
after(() => local.stop());

describe("price arithmetic", () => {
  test("the examples of the brief", () => {
    assert.equal(offerPrice({ mode: "percent", percent: 10 }, 24000, 24000, 0, "XOF"), 21600);
    assert.equal(reductionOf(21000, 24000), 12.5);
    assert.equal(percentPrice(12000, 40, 0, "XOF"), 16800);
    // A percentage in dirhams gives a whole price; one typed with centimes keeps them, and a small price never becomes free.
    assert.deepEqual([percentPrice(129, -20, 0, "MAD"), percentPrice(99, -15, 0, "MAD"), percentPrice(149.5, 0, 0, "MAD"), offerPrice({ mode: "manual", price: 149.5 }, 199, 199, 0, "MAD"), percentPrice(0.4, -10, 0, "MAD"), percentPrice(129, -20, 0, "EUR")], [103, 84, 149.5, 149.5, 0.36, 103.2]);
    assert.equal(variantPrice({}, "x", null, 12000, "XOF"), 12000);
    assert.deepEqual(switchMode({ mode: "percent", percent: 10 }, "manual", 21600, 24000), { mode: "manual", price: 21600 });
    assert.deepEqual(switchMode({ mode: "manual", price: 21000 }, "percent", 21000, 24000), { mode: "percent", percent: 10 });
    assert.deepEqual(switchMode({ mode: "manual", price: 17000 }, "percent", 17000, 12000, true), { mode: "percent", percent: 40 });
    assert.deepEqual(marginOf(21000, 2, { cost: 3500, other: 6500 }), { goods: 7000, other: 6500, left: 7500 });
    assert.ok(marginOf(9000, 2, { cost: 3500, other: 6500 })!.left < 0);
  });
  test("only percentages follow a new product price", () => {
    const pricing = { rounding: 100, variants: { a: { mode: "percent" as const, percent: 40 }, b: { mode: "manual" as const, price: 1 } }, quantity: { on: true, tiers: [{ quantity: 2, mode: "percent" as const, percent: 10 }, { quantity: 3, mode: "manual" as const, price: 30000 }] } };
    assert.deepEqual(repriced(pricing, 12000, 13000, "XOF").map((x) => [x.key, x.before, x.after]), [["a", 16800, 18200], ["2", 21600, 23400]]);
  });
  test("a whole order can never be free", () => {
    assert.ok(pricingProblem({ quantity: { on: true, tiers: [{ quantity: 2, mode: "percent", percent: 100 }] } }, 10));
    assert.equal(pricingProblem({ quantity: { on: true, tiers: [{ quantity: 2, mode: "percent", percent: 95 }] } }, 10), "");
  });
  test("the merchant's screen and the database agree on every percentage, rounding and currency", async () => {
    const cases: [Rule, number, number, number, string][] = [];
    for (const currency of ["XOF", "MAD"]) for (const normal of currency === "XOF" ? [12000, 8550, 37, 999, 24000, 1250001] : [199, 12.35, 0.4, 89.99, 1234.55])
      for (const rounding of currency === "XOF" ? [0, 100, 500, 1000] : [0, 1, 5, 10]) {
        for (let percent = 5; percent <= 100; percent += 5) cases.push([{ mode: "percent", percent }, normal, normal, rounding, currency]);
        cases.push([{ mode: "manual", price: Math.floor(normal / 2) }, normal, normal * 2, rounding, currency]);
      }
    const rows = await admin<{ v: string }>("select public.offer_price(c->0, (c->>1)::numeric, (c->>2)::numeric, (c->>3)::numeric, c->>4)::text as v from jsonb_array_elements($1::jsonb) with ordinality x (c, n) order by n", [JSON.stringify(cases)]);
    cases.forEach((c, i) => assert.equal(offerPrice(...c), Number(rows[i].v), JSON.stringify(c)));
    const ups = [5, 40, 100, -15, -95].flatMap((p) => [12000, 8550, 199].map((n) => [n, p] as const));
    const up = await admin<{ v: string }>("select public.percent_price((c->>0)::numeric, (c->>1)::integer, 100, 'XOF')::text v from jsonb_array_elements($1::jsonb) with ordinality x (c, n) order by n", [JSON.stringify(ups)]);
    ups.forEach(([n, p], i) => assert.equal(percentPrice(n, p, 100, "XOF"), Number(up[i].v), `${n} ${p}`));
  });
  test("the database refuses settings that make no sense", async () => {
    for (const bad of [{ rounding: 7 }, { quantity: { on: true, tiers: [{ quantity: 2, mode: "percent", percent: 100 }] } }, { quantity: { on: true, tiers: [{ quantity: 1, mode: "percent", percent: 10 }] } },
      { quantity: { on: true, tiers: [{ quantity: 2, mode: "manual", price: 0 }] } }, { addon: { on: true, product: "x", mode: "percent", percent: 10 } }, { variants: { [V50]: { mode: "percent", percent: 12 } } }, { also: { on: true, products: [1, 2, 3, 4, 5] } }, []])
      assert.ok((await price(SERUM, bad)).error, JSON.stringify(bad));
  });
});

describe("a shop's own prices", () => {
  test("variants follow their rule, the photo and the stock", async () => {
    const p = await call("public_shop_product", { p_slug: "pousse-ci", p_product: "serum" });
    assert.deepEqual(p.variants.map((v: any) => [v.size, v.price, v.soldOut, v.stock, v.photo]), [["30 ml", 12000, false, 5, 1], ["50 ml", 16800, false, null, null], ["100 ml", 25000, true, 0, null]]);
    assert.deepEqual(p.variants[0].offers, [{ quantity: 2, total: 21000, saved: 3000 }, { quantity: 3, total: 30600, saved: 5400 }]);
    assert.ok(!JSON.stringify(p).includes("3500"), "the purchase cost stays private");
  });
  test("without a price in its currency a product is not sold there; with one, it is, and nothing is converted", async () => {
    ok(await owner.from("store_products").insert({ store_id: MA, product_id: SERUM, media }));
    assert.equal((await owner.from("storefronts").update({ status: "published" }).eq("store_id", MA)).error?.message, "product_required");
    ok(await owner.from("store_products").update({ price: 199, price_currency: "MAD" }).eq("store_id", MA));
    ok(await owner.from("storefronts").update({ status: "published" }).eq("store_id", MA));
    assert.equal((await quote([{ id: V50, quantity: 1 }], "pousse-ma")).total, 199);
    assert.equal((await quote([{ id: V30, quantity: 1 }])).total, 12000);
    // A shop that changes currency never sells at the old number, and neither do its typed offers, costs or delivery fee.
    const typed = { cost: 40, other: 20, quantity: { on: true, tiers: [{ quantity: 2, mode: "manual", price: 350 }] } };
    ok(await owner.from("store_products").update({ pricing: typed }).eq("store_id", MA)); ok(await owner.from("storefronts").update({ delivery_fee: 30 }).eq("store_id", MA));
    const kept = async () => { const { data } = await owner.from("store_products").select("price, price_currency, pricing").eq("store_id", MA).single(), { data: f } = await owner.from("storefronts").select("delivery_fee").eq("store_id", MA).single(); return [Number(data!.price), data!.price_currency, data!.pricing, f!.delivery_fee === null ? null : Number(f!.delivery_fee)]; };
    ok(await owner.from("stores").update({ currency: "EUR" }).eq("id", MA));
    assert.deepEqual((await quote([{ id: V50, quantity: 1 }], "pousse-ma")).missing, [V50]);
    assert.deepEqual(await kept(), [199, "MAD", {}, null], "set aside, never read as euros");
    ok(await owner.from("store_products").update({ price: 20, price_currency: "EUR" }).eq("store_id", MA));
    assert.equal((await quote([{ id: V50, quantity: 2 }], "pousse-ma")).total, 40, "350 dirhams is not 350 euros");
    ok(await owner.from("store_products").update({ price: 199, price_currency: "MAD" }).eq("store_id", MA));
    ok(await owner.from("stores").update({ currency: "MAD" }).eq("id", MA));
    assert.deepEqual(await kept(), [199, "MAD", typed, 30], "back to dirhams, back as it was");
    ok(await owner.from("store_products").update({ pricing: {} }).eq("store_id", MA)); ok(await owner.from("storefronts").update({ delivery_fee: null }).eq("store_id", MA));
  });
  test("another merchant can neither read nor change any of it", async () => {
    assert.equal(ok(await merchant.from("store_products").select("pricing"))!.length, 0);
    await merchant.from("store_products").update({ pricing: {} }).eq("store_id", CI);
    assert.equal((await quote([{ id: V30, quantity: 2 }])).total, 21000);
    for (const f of ["shop_quote", "shop_sellable"]) assert.ok((await visitor.rpc(f, f === "shop_quote" ? { p_slug: "pousse-ci", p_lines: [] } : { p_slug: "pousse-ci" })).error, f);
    assert.deepEqual(await call("offer_stats", { p_store: CI }, merchant), []);
  });
});

describe("offers", () => {
  test("mixed pieces share one offer, to the last franc", async () => {
    const q = await quote([{ id: V30, quantity: 1 }, { id: V50, quantity: 1 }]);
    assert.deepEqual([q.goods, q.saved, q.total], [25800, 3000, 25800]);
    assert.equal(q.lines.reduce((s: number, l: any) => s + l.total, 0), 25800);
    assert.equal((await quote([{ id: V30, quantity: 4 }])).total, 40800, "a percentage counts on every piece");
    assert.equal((await quote([{ id: V30, quantity: 1 }])).saved, 0);
  });
  test("the add-on needs its product, and never comes ticked or twice", async () => {
    const q = await quote([{ id: V30, quantity: 2 }]);
    assert.deepEqual([q.addon.host, q.addon.name, q.addon.choices[0].normal, q.addon.choices[0].price, q.total], [SERUM, "Gel", 8500, 6500, 21000]);
    assert.deepEqual(q.also.map((x: any) => x.name), ["Lait", "Gel"]);
    assert.equal((await quote([{ id: V30, quantity: 2 }, { id: GEL, quantity: 1, offer: "addon", host: SERUM }])).total, 27500);
    assert.deepEqual((await quote([{ id: MILK, quantity: 1 }, { id: GEL, quantity: 1, offer: "addon", host: SERUM }])).missing, [GEL]);
    assert.equal((await quote([{ id: V30, quantity: 1 }, { id: MILK, quantity: 1, offer: "addon", host: SERUM }])).missing[0], MILK);
    assert.equal((await quote([{ id: V30, quantity: 1 }, { id: GEL, quantity: 2, offer: "addon", host: SERUM }])).error, "invalid_cart");
  });
  test("delivery: unknown, free, or added to the total", async () => {
    assert.equal((await quote([{ id: GEL, quantity: 1 }])).delivery, null);
    ok(await owner.from("storefronts").update({ delivery_fee: 1500 }).eq("store_id", CI));
    assert.deepEqual([(await quote([{ id: GEL, quantity: 1 }])).delivery, (await quote([{ id: GEL, quantity: 1 }])).total], [1500, 10000]);
    ok(await owner.from("storefronts").update({ delivery_fee: 0 }).eq("store_id", CI));
    assert.deepEqual([(await quote([{ id: GEL, quantity: 1 }])).delivery, (await quote([{ id: GEL, quantity: 1 }])).total], [0, 8500]);
  });
  test("a shop without a theme keeps its totals: no offer, no delivery line", async () => {
    ok(await owner.from("storefronts").update({ theme: "", delivery_fee: 1500 }).eq("store_id", CI));
    const q = await quote([{ id: V30, quantity: 2 }]);
    assert.deepEqual([q.total, q.saved, q.delivery, q.addon], [24000, 0, null, undefined]);
    assert.deepEqual((await call("public_shop_product", { p_slug: "pousse-ci", p_product: "serum" })).variants[0].offers, []);
    ok(await owner.from("storefronts").update({ theme: "pousse", delivery_fee: 0 }).eq("store_id", CI));
  });
});

describe("orders", () => {
  const stockOf = async () => (await admin<{ stock: number }>("select stock from public.product_variants where id = $1", [V30]))[0].stock;
  let first: any;
  test("the price shown is the price charged, and a wrong one is refused", async () => {
    const lines = [{ id: V30, quantity: 2 }, { id: GEL, quantity: 1, offer: "addon", host: SERUM }];
    assert.equal((await place(lines, 1)).error, "price_changed");
    const request = crypto.randomUUID();
    const [a, b] = [await place(lines, 27500, { p_request: request, p_phone: "+225 0700000001" }), await place(lines, 27500, { p_request: request, p_phone: "+225 0700000001" })];
    const again = await place(lines, 27500, { p_phone: "+225 0700000001" });
    assert.deepEqual([b.reference, again.reference], [a.reference, a.reference], "a double tap or a second form is one order");
    first = a;
    const [order] = await admin<any>("select * from public.orders where id = $1", [a.id]);
    assert.deepEqual([Number(order.total), order.currency, order.items, order.product_name], [27500, "XOF", 3, "2 × Serum – 30 ml + Gel"]);
    assert.deepEqual((await admin<any>("select offer, line_total, normal_price from public.order_items where order_id = $1 order by position", [a.id])).map((i) => [i.offer, Number(i.line_total), Number(i.normal_price)]), [["quantity", 21000, 12000], ["addon", 6500, 8500]]);
    assert.equal(await stockOf(), 3);
  });
  test("one offer after the order, added once to the same order", async () => {
    const offer = await call("public_after_offer", { p_slug: "pousse-ci", p_order: first.id });
    assert.deepEqual([offer.name, offer.choices.map((c: any) => [c.label, c.normal, c.price])], ["Solaire", [["Visage", 8000, 6000], ["Corps", 8000, 6000]]]);
    const answer = (id: string | null, p = 6000) => call("answer_after_offer", { p_slug: "pousse-ci", p_order: first.id, p_id: id, p_price: p });
    assert.equal((await answer(FACE, 1)).error, "price_changed");
    assert.equal((await answer(GEL)).error, "unavailable");
    assert.deepEqual([(await answer(FACE)).total, (await answer(FACE)).total, (await answer(null)).added], [33500, 33500, true]);
    assert.equal(await call("public_after_offer", { p_slug: "pousse-ci", p_order: first.id }), null);
    const [order] = await admin<any>("select * from public.orders where id = $1", [first.id]);
    assert.deepEqual([Number(order.total), order.items, order.product_name], [33500, 4, "2 × Serum – 30 ml + Gel + Solaire – Visage"]);
    assert.equal(await call("public_after_offer", { p_slug: "pousse-ci", p_order: crypto.randomUUID() }), null);
  });
  test("past orders keep their price, and their lines cannot be edited", async () => {
    ok(await price(SERUM, { ...SERUM_PRICING, quantity: { on: false, tiers: [] } }, { price: 15000, price_currency: "XOF" }));
    await owner.from("orders").update({ items: 1, product_name: "x", delivery_fee: 9 }).eq("id", first.id);
    const [order] = await admin<any>("select * from public.orders where id = $1", [first.id]);
    assert.deepEqual([Number(order.total), order.items, Number(order.delivery_fee)], [33500, 4, 0]);
    ok(await price(SERUM, SERUM_PRICING, { price: null, price_currency: "" }));
  });
  test("real stock: never oversold, back on the shelf once when cancelled", async () => {
    assert.deepEqual((await place([{ id: V30, quantity: 4 }], 40800)).error, "not_enough");
    assert.equal((await place([{ id: V100, quantity: 1 }], 25000)).error, "unavailable");
    for (const [status, left] of [["cancelled", 5], ["returned", 5], ["confirmed", 3], ["delivered", 3]] as const) { ok(await owner.from("orders").update({ status }).eq("id", first.id)); assert.equal(await stockOf(), left, status); }
  });
  test("statistics per offer, one currency at a time", async () => {
    await call("note_offer_view", { p_slug: "pousse-ci", p_product: SERUM, p_kind: "quantity" });
    await call("note_offer_view", { p_slug: "pousse-ci", p_product: SERUM, p_kind: "after" });
    const stats = (await call("offer_stats", { p_store: CI }, owner)) as any[];
    assert.deepEqual(stats.map((s) => [s.kind, s.shown, s.accepted, s.revenue, s.currency]).sort(), [["addon", 0, 1, 6500, "XOF"], ["after", 1, 1, 6000, "XOF"], ["quantity", 1, 1, 9000, "XOF"]]);
  });
});

describe("landing page Routine", () => {
  const blocks = [{ id: "h", type: "hero", title: "Douce" }, { id: "x", type: "show", hidden: true }, { id: "f", type: "form" }];
  const page = { id: PAGE, product_id: SERUM, store_id: CI, slug: "serum-routine", title: "Serum", price: 1, currency: "XOF", template: "routine", style: "pousse", blocks };
  const order = async (lines: Line[], total: number, over = {}) => call("place_page_order", { p_page: "serum-routine", p_lines: lines, p_total: total, p_name: "Awa Koné", p_phone: `+225 05 0${++phone}`, p_city: "Bouaké", p_address: "Centre", p_note: "", p_request: crypto.randomUUID(), p_token: await token("pousse-ci"), p_trap: "", p_source: { ad: "facebook", source: "facebook", campaign: "test", content: "video1" }, ...over });
  test("needs the form and a shop that sells the product", async () => {
    assert.equal((await owner.from("landing_pages").insert({ ...page, status: "published", blocks: [] })).error?.message, "form_required");
    assert.equal((await owner.from("landing_pages").insert({ ...page, status: "published", store_id: null })).error?.message, "shop_required");
    ok(await owner.from("landing_pages").insert(page));
    assert.equal(await call("public_landing", { p_page: "serum-routine" }), null);
    ok(await owner.from("landing_pages").update({ status: "published" }).eq("id", PAGE));
  });
  test("sells at the shop's price with its offers, even when the shop has no theme", async () => {
    ok(await owner.from("storefronts").update({ theme: "" }).eq("store_id", CI));
    const l = await call("public_landing", { p_page: "serum-routine" });
    assert.deepEqual([l.blocks.map((b: any) => b.id), l.product.variants[0].offers.length, l.shop.slug, Object.keys(l.photos)], [["h", "f"], 2, "pousse-ci", ["a", "b"]]);
    assert.equal((await call("public_page_quote", { p_page: "serum-routine", p_lines: [{ id: V50, quantity: 2 }] })).total, 30600);
    assert.equal((await quote([{ id: V50, quantity: 2 }])).total, 33600, "the shop itself is unchanged");
    const placed = await order([{ id: V50, quantity: 2 }], 30600);
    const [o] = await admin<any>("select * from public.orders where id = $1", [placed.id]);
    assert.deepEqual([o.page_id, o.store_id, o.ad_source, o.utm_campaign, o.product_name], [PAGE, CI, "facebook", "test", "2 × Serum – 50 ml"]);
    assert.equal((await call("public_after_offer", { p_slug: "pousse-ci", p_order: placed.id })).name, "Solaire");
    assert.equal((await order([{ id: MILK, quantity: 1 }], 7500)).error, "invalid_cart");
    ok(await owner.from("storefronts").update({ theme: "pousse" }).eq("store_id", CI));
  });
  test("visits, orders and deliveries per ad", async () => {
    for (const ad of ["facebook", "facebook", ""]) await call("note_page_visit", { p_page: "serum-routine", p_ad: ad });
    await admin("update public.orders set status = 'delivered' where page_id = $1", [PAGE]);
    const stats = (await call("page_stats", {}, owner)) as any[];
    assert.deepEqual(stats.map((s) => [s.ad, s.visits, s.orders, s.delivered]).sort(), [["", 1, 0, 0], ["facebook", 2, 1, 1]]);
    assert.deepEqual(await call("page_stats", {}, merchant), []);
  });
  test("an earlier page keeps its own price and its checkout; the new ones refuse that checkout", async () => {
    ok(await owner.from("landing_pages").insert({ id: OLD, product_id: SERUM, store_id: CI, slug: "serum-old", title: "Old", price: 9999, currency: "XOF", status: "published" }));
    assert.equal(await call("public_landing", { p_page: "serum-old" }), null);
    assert.equal((await call("public_page", { p_slug: "serum-old" })).price, 9999);
    const cod = async (slug: string) => call("place_cod_order", { p_slug: slug, p_name: "Awa Koné", p_phone: "+225 0101010199", p_city: "Man", p_address: "Centre", p_quantity: 1, p_note: "", p_request: crypto.randomUUID(), p_token: (await admin<{ t: string }>(`select i || '.' || public.checkout_signature($1, i) as t from (select floor(extract(epoch from now()))::bigint - 20 as i) x`, [slug]))[0].t, p_trap: "" });
    assert.equal((await cod("serum-old")).total, 9999);
    assert.equal((await cod("serum-routine")).error, "page_unavailable");
  });
  test("only plain colours and known pictures can be stored with a page", async () => {
    const set = async (patch: object) => (await owner.from("landing_pages").update(patch).eq("id", PAGE)).error;
    for (const bad of [{ palette: { tokens: { top: "red;}body{display:none" } } }, { palette: { tokens: { top: "url(x)" } } }, { palette: { x: 1 } }, { blocks: [...blocks, { id: "z", type: "show", photo: "https://evil.example/x.png" }] },
      { blocks: [...blocks, { id: "z", type: "compare", items: [{ title: "", text: "", photo: "//evil" }] }] }, { cutouts: { a: { path: "https://evil.example/x.png", ratio: 1, box: [1, 2, 3, 4], foot: [1, 2] } } }, { cutouts: { a: { path: `${OWNER.id}/x/c.webp`, ratio: "1;}", box: [], foot: [] } } }, { blocks: [...blocks, { id: "z", type: "show", video: "https://evil.example/x.mp4" }] }, { blocks: [...blocks, { id: "z", type: "show", video: `${OWNER.id}/x/page.html` }] }, { blocks: [...blocks, { id: "z", type: "show", seconds: "1;" }] },
      { voice: { shout: true } }]) assert.ok(await set(bad), JSON.stringify(bad));
    assert.equal(await set({ palette: { source: "auto", color: "#2f9e44", mood: "soft", tokens: { top: "#aee9b2" }, byColor: { Vert: { top: "#aee9b2" } } }, voice: { tu: true }, cutouts: { a: { path: `${OWNER.id}/x/cut-a.webp`, ratio: 1, box: [32.7, 3, 67.4, 90.7], foot: [50, 34.3] } } }), null);
    assert.equal(await set({ template: "demonstration", blocks: [...blocks, { id: "z", type: "show", video: `${OWNER.id}/landing/x/a.mp4`, seconds: 32, photo: "p0" }, { id: "y", type: "box", items: [{ title: "Le câble", text: "" }] }, { id: "w", type: "choice" }] }), null);
    assert.equal(await set({ template: "routine", blocks }), null);
    assert.ok((await owner.from("storefronts").update({ guarantee: { refund: true } }).eq("store_id", CI)).error);
  });
  test("the button that served is kept, and how far people read is counted", async () => {
    const placed = await order([{ id: V50, quantity: 1 }], 16800, { p_button: "show" });
    assert.equal((await admin<any>("select order_button from public.orders where id = $1", [placed.id]))[0].order_button, "show");
    for (const [kind, key] of [["opened", "show"], ["left", "reviews"], ["left", "reviews"], ["left", "<script>"], ["x", "hero"]]) await call("note_page_event", { p_page: "serum-routine", p_kind: kind, p_key: key });
    assert.deepEqual((ok(await owner.from("page_events").select("kind,key,n")) as any[]).map((e) => [e.kind, e.key, e.n]).sort(), [["left", "reviews", 2], ["opened", "show", 1]]);
    assert.equal(ok(await merchant.from("page_events").select("key"))!.length, 0);
  });
});

describe("real reviews", () => {
  const review = { product_id: SERUM, rating: 5, body: "Ma peau est plus douce.", first_name: "Mariam", city: "Abidjan", consent: true };
  const leave = (key: string, over = {}) => call("leave_review", { p_key: key, p_product: SERUM, p_rating: 4, p_body: "Bien reçu, il colle un peu.", p_name: "Awa", p_city: "Bouaké", p_consent: true, ...over });
  test("a link exists only for a delivered order, and only its merchant can make it", async () => {
    const [o] = await admin<any>("select id from public.orders where page_id = $1 and status = 'delivered' limit 1", [PAGE]);
    const [pending] = await admin<any>("select id from public.orders where status = 'pending' limit 1");
    assert.equal(await call("review_link", { p_order: pending.id }, owner), null);
    assert.equal(await call("review_link", { p_order: o.id }, merchant), null);
    const key = await call("review_link", { p_order: o.id }, owner);
    assert.equal(await call("review_link", { p_order: o.id }, owner), key, "always the same link");
    const ask = await call("public_review", { p_key: key });
    assert.deepEqual([ask.shop, ask.firstName, ask.done, ask.products.map((p: any) => p.name)], ["Pousse", "Awa", false, ["Serum"]]);
    assert.ok(!JSON.stringify(ask).includes("+225"), "never the phone");
    assert.equal((await leave(key, { p_consent: false })).error, "consent");
    assert.equal((await leave(key, { p_product: MILK })).error, "closed");
    assert.equal((await leave(key, { p_rating: 9 })).error, "invalid");
    assert.deepEqual([(await leave(key)).done, (await leave(key, { p_rating: 1 })).done], [true, true]);
    assert.equal((await admin<any>("select count(*)::int n, min(rating) r from public.reviews"))[0].n, 1, "one review per order");
  });
  test("a review added by hand needs consent, and can never pass for a delivered order", async () => {
    const add = async (patch = {}) => (await owner.from("reviews").insert({ ...review, ...patch })).error;
    assert.ok(await add({ consent: false }));
    assert.ok(await add({ source: "link" }), "the source cannot be claimed");
    assert.ok(await add({ first_name: "Awa 0701020304" }), "no phone number");
    assert.ok((await merchant.from("reviews").insert(review)).error, "another merchant's product");
    for (let i = 0; i < 3; i++) assert.equal(await add({ first_name: `M${"ab"[i % 2]}` }), null);
    const page = async () => (await call("public_landing", { p_page: "serum-routine" })).reviews;
    assert.equal((await page()).rating, null, "no score below five reviews");
    assert.equal(await add({ rating: 1, body: "Pas pour moi" }), null);
    const shown = await page();
    assert.deepEqual([shown.rating, shown.list.length, shown.list[0].delivered, shown.list[1].delivered], [{ average: 4, count: 5 }, 5, true, false]);
  });
  test("words cannot be changed, and hiding a bad review does not lift the score", async () => {
    assert.ok((await owner.from("reviews").update({ body: "Parfait" }).eq("rating", 1)).error);
    ok(await owner.from("reviews").update({ hidden: true }).eq("rating", 1));
    const shown = (await call("public_landing", { p_page: "serum-routine" })).reviews;
    assert.deepEqual([shown.list.length, shown.rating.average], [4, 4]);
  });
});
