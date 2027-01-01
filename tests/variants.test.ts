/** Variants and the products file: rules, then a real shop order for one variant on the real migrations. */
import "./support/app-modules.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ANON_KEY, LOCAL_PASSWORD, MERCHANT, OWNER, startLocalSupabase } from "./support/local-supabase.ts";
import { useClient } from "./support/test-client.ts";

const { combine, readVariants, toVariantDraft, variantLabel } = await import("../src/lib/products/variants.ts");
const { productsCsv, readProductsCsv } = await import("../src/lib/products/csv.ts");
const draft = (over = {}) => ({ id: crypto.randomUUID(), color: "", size: "", model: "", sku: "", price: "", available: true, ...over });

test("lists of colours and sizes become every combination, once", () => {
  let n = 0;
  const kept = draft({ color: "red", size: "S", price: "9" });
  const all = combine([kept], { color: "Red, Blue, red ", size: "S;M", model: "" }, () => `n${n++}`);
  assert.deepEqual(all.map(variantLabel), ["red / S", "Red / M", "Blue / S", "Blue / M"]);
  assert.equal(all[0], kept);
  assert.equal(combine([], { color: " ", size: "", model: "" }, () => "x").length, 0);
});

test("what is wrong with a list of variants", () => {
  const rows = [draft({ color: "Red" }), draft({ color: " red " }), draft(), draft({ size: "M", price: "0" }), draft({ size: "L", sku: "A1" }), draft({ size: "XL", sku: "a1" })];
  assert.deepEqual(Object.keys(readVariants(rows).errors), [rows[1], rows[2], rows[3], rows[5]].map((r) => r.id));
  assert.deepEqual(readVariants([draft({ size: "M", price: "5 000" })]).variants[0].price, 5000);
  assert.match(readVariants(Array.from({ length: 51 }, (_, i) => draft({ size: String(i) }))).problem!, /50/);
});

test("the products file: reading, and what is set aside", () => {
  const read = readProductsCsv([
    "Nom;SKU;Prix;Pays;Couleur;Taille;Variant_SKU;Variant_price;available;features",
    "Robe;R1;10 000;Sénégal;Rouge;S;R1-S;;yes;Coton|Léger",
    "Robe;R1;10 000;Sénégal;Rouge;M;R1-M;12 000;no;",
    "Lampe;;5000;Tchad;;;;;;",
    "Lampe;;5000;Zambie;;;;;;",
    "Sac;S1;7000;Senegal;;;;;;",
    "Montre;;0;Senegal;;;;;;",
    "Stylo;;100;Mars;;;;;;",
    "Jupe;;100;Senegal;Bleu;S;;;;",
    "Jupe;;100;Senegal;bleu;s;;;;",
  ].join("\r\n"), [{ name: "Old bag", sku: "s1", targetCountry: "Mali" }, { name: "LAMPE", targetCountry: "Chad" }]);
  assert.equal(read.error, null);
  assert.deepEqual(read.ready.map((p) => [p.input.name, p.input.targetCountry, p.input.currency, p.input.price, p.input.status, p.variants.length]), [["Robe", "Senegal", "XOF", 10000, "draft", 2], ["Lampe", "Zambia", "ZMW", 5000, "draft", 0]]);
  assert.deepEqual(read.ready[0].variants[1], { color: "Rouge", size: "M", model: "", sku: "R1-M", price: 12000, available: false });
  assert.deepEqual(read.ready[0].input.features, ["Coton", "Léger"]);
  assert.deepEqual(read.duplicates.map((d) => d.line), [4, 6]);
  assert.deepEqual(read.errors.map((e) => e.line), [7, 8, 10]); // a skirt with one wrong line is not added at all
  assert.match(readProductsCsv("name,price\nA,1", []).error!, /country/);
  assert.match(readProductsCsv("name,price,country", []).error!, /no products/);
});

test("an exported file comes back the same, and cannot run as a formula", () => {
  const product = { id: "1", name: '=HYPERLINK("x")', sku: "A", description: 'Says "hi",\nthen leaves', images: [], price: 5000, compareAtPrice: 6000, currency: "XAF", features: ["a", "b"], benefits: [], category: "Electronics", targetCountry: "Chad", targetLanguage: "French", targetAudience: "All", marketingTone: "Friendly", status: "active" } as never;
  const file = productsCsv([product], new Map([["1", [{ id: "v", color: "Red", size: "", model: "", sku: "A-R", price: null, available: false }]]]));
  assert.ok(file.includes(`"'=HYPERLINK(""x"")"`));
  const [back] = readProductsCsv(file, []).ready;
  const { name, description, price, compareAtPrice, currency, features, category } = back.input;
  assert.deepEqual([name, description, price, compareAtPrice, currency, features, category], ['=HYPERLINK("x")', 'Says "hi",\nthen leaves', 5000, 6000, "XAF", ["a", "b"], "Electronics"]);
  assert.deepEqual(back.variants, [{ color: "Red", size: "", model: "", sku: "A-R", price: null, available: false }]);
});

test("variants in a shop", async (t) => {
  const local = await startLocalSupabase();
  t.after(() => local.stop());
  process.env.NEXT_PUBLIC_SUPABASE_URL = local.url;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON_KEY;
  const client = () => createClient(local.url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const signIn = async (email: string) => { const c = client(); assert.equal((await c.auth.signInWithPassword({ email, password: LOCAL_PASSWORD })).error, null); return c; };
  const [owner, other, visitor] = [await signIn(OWNER.email), await signIn(MERCHANT.email), client()];
  useClient(owner);
  const repo = await import("../src/lib/products/variants-repository.ts");
  const ok = <T,>(r: { data: T; error: unknown }) => { assert.equal(r.error, null, JSON.stringify(r.error)); return r.data; };
  const admin = async <T,>(sql: string) => (await local.db.query<T>(sql)).rows;
  const [STORE, DRESS, LAMP, RED_S, RED_M, BLUE] = Array.from({ length: 6 }, () => crypto.randomUUID());
  const product = (id: string, name: string, price: number, over = {}) => ({ id, name, slug: name.toLowerCase(), price, currency: "XOF", category: "Other", target_country: "Senegal", target_language: "French", target_audience: "", ...over });
  ok(await owner.from("stores").insert({ id: STORE, name: "Shop", currency: "XOF" }));
  for (const p of [product(DRESS, "Robe", 10000, { compare_at_price: 12000 }), product(LAMP, "Lampe", 5000)]) ok(await owner.from("products").insert(p));
  ok(await owner.from("storefronts").insert({ store_id: STORE, slug: "shop", phone: "+221770000000", delivery_note: "Dakar", returns_note: "7 days" }));
  for (const id of [DRESS, LAMP]) ok(await owner.from("store_products").insert({ store_id: STORE, product_id: id, visible: true, media: [{ id: "a", s: "a", l: "a" }] }));
  ok(await owner.from("storefronts").update({ status: "published" }).eq("store_id", STORE));
  const rpc = async <T,>(name: string, args: object, c: SupabaseClient = visitor) => ok(await c.rpc(name, args)) as T;
  const order = async (lines: object[], total: number, over = {}) => {
    const [{ token }] = await admin<{ token: string }>("select i || '.' || public.checkout_signature('store:shop', i) as token from (select floor(extract(epoch from now()))::bigint - 20 as i) x");
    return rpc<{ reference?: string; error?: string; ids?: string[]; total?: number }>("place_store_order", { p_slug: "shop", p_lines: lines, p_total: total, p_name: "Awa Ndiaye", p_phone: "+221 77 000 00 01", p_city: "Dakar", p_address: "Rue 10", p_note: "", p_request: crypto.randomUUID(), p_token: token, p_trap: "", ...over });
  };
  const reset = () => admin("delete from public.orders");
  type Card = { id: string; price: number; soldOut: boolean; options: boolean };
  const card = async (id: string) => (await rpc<{ products: Card[] }>("public_shop_products", { p_slug: "shop" })).products.find((p) => p.id === id)!;
  const v = (id: string, color: string, size: string, price: number | null, available = true) => ({ id, color, size, model: "", sku: "", price, available });

  await t.test("a product without variants is sold exactly as before", async () => {
    assert.deepEqual([(await card(LAMP)).price, (await card(LAMP)).options], [5000, false]);
    assert.ok((await order([{ id: LAMP, quantity: 1 }], 5000)).reference);
    const [line] = await admin<{ product_id: string; variant_id: string | null; name: string }>("select product_id, variant_id, name from public.order_items");
    assert.deepEqual([line.product_id, line.variant_id, line.name], [LAMP, null, "Lampe"]);
    await reset();
  });

  await repo.saveVariants(DRESS, [v(RED_S, "Rouge", "S", 8000), v(RED_M, "Rouge", "M", null), v(BLUE, "Bleu", "S", 7000, false)]);

  await t.test("buyers see the lowest price they can really buy, and every choice", async () => {
    assert.deepEqual([(await card(DRESS)).price, (await card(DRESS)).options, (await card(DRESS)).soldOut], [8000, true, false]);
    const page = await rpc<{ variants: { id: string; price: number; soldOut: boolean; compareAtPrice: number }[] }>("public_shop_product", { p_slug: "shop", p_product: "robe" });
    assert.deepEqual(page.variants.map((x) => [x.id, x.price, x.soldOut, x.compareAtPrice]), [[RED_S, 8000, false, 12000], [RED_M, 10000, false, 12000], [BLUE, 7000, true, 12000]]);
    const cart = await rpc<{ id: string; name: string; price: number }[]>("public_shop_cart", { p_slug: "shop", p_ids: [RED_M, DRESS, LAMP] });
    assert.deepEqual(cart.map((x) => [x.name, x.price]).sort(), [["Lampe", 5000], ["Robe – Rouge / M", 10000]]);
  });

  await t.test("two variants of one product, at the database's prices", async () => {
    assert.deepEqual(await order([{ id: RED_S, quantity: 2 }, { id: RED_M, quantity: 1 }], 20000), { error: "price_changed", total: 26000 });
    const first = await order([{ id: RED_S, quantity: 2 }, { id: RED_M, quantity: 1 }], 26000);
    assert.ok(first.reference);
    const lines = await admin<{ product_id: string; variant_id: string; name: string; unit_price: string }>("select product_id, variant_id, name, unit_price from public.order_items order by position");
    assert.deepEqual(lines.map((l) => [l.product_id, l.variant_id, l.name, Number(l.unit_price)]), [[DRESS, RED_S, "Robe – Rouge / S", 8000], [DRESS, RED_M, "Robe – Rouge / M", 10000]]);
    assert.equal((await order([{ id: RED_S, quantity: 2 }, { id: RED_M, quantity: 1 }], 26000)).reference, first.reference); // filled in twice: one order
    await reset();
    assert.ok((await order([{ id: RED_S, quantity: 1 }], 8000)).reference);
    await reset();
  });

  await t.test("the product itself and a sold out variant cannot be ordered", async () => {
    assert.deepEqual((await order([{ id: DRESS, quantity: 1 }], 10000)).ids, [DRESS]);
    assert.deepEqual((await order([{ id: BLUE, quantity: 1 }], 7000)).ids, [BLUE]);
    await repo.saveVariants(DRESS, [v(BLUE, "Bleu", "S", 7000, false)]);
    assert.equal((await card(DRESS)).soldOut, true);
  });

  await t.test("a deleted variant leaves past orders readable", async () => {
    await repo.saveVariants(DRESS, [v(RED_S, "Rouge", "S", null)]);
    await order([{ id: RED_S, quantity: 1 }], 10000);
    await repo.saveVariants(DRESS, []);
    const [line] = await admin<{ variant_id: string | null; name: string }>("select variant_id, name from public.order_items");
    assert.deepEqual([line.variant_id, line.name], [null, "Robe – Rouge / S"]);
    assert.equal((await card(DRESS)).price, 10000);
  });

  await t.test("private to their merchant", async () => {
    await repo.saveVariants(DRESS, [v(RED_S, "Rouge", "S", null)]);
    for (const c of [other, visitor]) assert.ok(!(await c.from("product_variants").select("id")).data?.length);
    assert.ok((await other.from("product_variants").insert({ product_id: DRESS, color: "x" })).error);
    assert.ok((await visitor.rpc("shop_buyable", { p_slug: "shop" })).error);
    assert.ok((await owner.from("product_variants").insert({ product_id: DRESS, color: "ROUGE", size: "s" })).error);
  });

  await t.test("the migration can be run again", async () => {
    await local.db.exec(readFileSync("supabase/migrations/0016_product_variants.sql", "utf8"));
    assert.deepEqual((await repo.listVariants(DRESS)).map(toVariantDraft).map(variantLabel), ["Rouge / S"]);
  });
});
