/** Where a buyer came from: read at the first visit, kept until the order, and carried by the real checkouts into the database. */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { arrivalScript, forgetSource, noteSource, readSource, sourceOf } from "../src/lib/storefront/source.ts";
import { ANON_KEY, OWNER, startLocalSupabase } from "./support/local-supabase.ts";

const supabase = await startLocalSupabase(), db = supabase.db;
after(() => supabase.stop());

const kept = new Map<string, string>();
const visit = (search: string, referrer = "") => Object.assign(globalThis, {
  window: { location: { search } }, document: { referrer },
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) },
});

test("the source comes from the link, then from the ad network's own mark, then from the site before", () => {
  const ad = (search: string, referrer = "") => sourceOf(search, referrer)?.ad ?? "";
  assert.equal(ad("?utm_source=Facebook_Ads&fbclid=1"), "Facebook_Ads"); assert.equal(ad("?fbclid=abc"), "facebook"); assert.equal(ad("?ttclid=abc"), "tiktok"); assert.equal(ad("?gclid=x"), "google");
  assert.equal(ad("", "https://l.instagram.com/"), "instagram"); assert.equal(ad("", "https://www.google.sn/search"), "google"); assert.equal(ad("", "https://evilfacebook.com/"), ""); assert.equal(ad("", ""), ""); assert.equal(sourceOf("?x=1", "https://autre.test/"), null);
  assert.deepEqual(sourceOf(`?utm_campaign=No%C3%ABl&utm_content=video%0A1&utm_source=${"a".repeat(500)}`, ""), { ad: "a".repeat(120), source: "a".repeat(120), campaign: "Noël", content: "video 1" });
});
test("the first known source wins and lasts until the order; each page has its own", () => {
  visit(""); noteSource("p-a"); assert.equal(readSource("p-a"), null, "unknown stays empty");
  visit("?fbclid=1"); noteSource("p-a"); visit("?utm_source=tiktok"); noteSource("p-a"); assert.equal(readSource("p-a")?.ad, "facebook"); assert.equal(readSource("p-b"), null);
  visit(""); noteSource("p-a"); assert.equal(readSource("p-a")?.ad, "facebook", "a later visit without a source changes nothing");
  assert.equal(readSource("p-a", Date.now() + 31 * 86_400_000), null, "forgotten after a month"); forgetSource("p-a"); assert.equal(readSource("p-a"), null);
  Object.assign(globalThis, { localStorage: { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() { throw new Error("blocked"); } } }); noteSource("p-a"); forgetSource("p-a"); assert.equal(readSource("p-a"), null, "a browser that keeps nothing breaks nothing");
});

test("a buyer who leaves before the page's scripts arrive keeps the ad they came from", () => {
  const html = (search: string, referrer = "") => { visit(search, referrer); Object.assign(globalThis, { location: { search, origin: "https://shop.test" } }); (0, eval)(arrivalScript("s-x")); };
  kept.clear(); html("?utm_source=facebook&utm_campaign=test&utm_content=video1"); html("", "https://shop.test/p/a"); noteSource("s-x");
  assert.deepEqual([readSource("s-x")?.ad, readSource("s-x")?.campaign, readSource("s-x")?.content], ["facebook", "test", "video1"]); assert.deepEqual([...kept.keys()], ["storavid-source-s-x"], "the address put aside is removed");
  forgetSource("s-x"); html("?ref=1"); html("?ttclid=1"); html("?fbclid=1"); noteSource("s-x"); assert.equal(readSource("s-x")?.ad, "tiktok", "the first one that says something"); forgetSource("s-x");
  html("", "https://shop.test/p/a"); html(""); assert.equal(kept.size, 0, "nothing to say, nothing kept"); noteSource("s-x"); assert.equal(readSource("s-x"), null);
});

const rpc = (name: string, args: object) => fetch(`${supabase.url}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: ANON_KEY, "content-type": "application/json" }, body: JSON.stringify(args) }).then((r) => r.json());
before(async () => {
  await db.exec(`insert into stores (id, owner_id, name, currency) values ('10000000-0000-4000-8000-000000000001', '${OWNER.id}', 'B', 'XOF');
    insert into products (id, owner_id, name, slug, category, target_country, currency, price, target_language, target_audience, marketing_tone, status) values ('20000000-0000-4000-8000-000000000001', '${OWNER.id}', 'Lampe', 'lampe', 'Other', 'Senegal', 'XOF', 5000, 'French', 'Familles', 'Premium', 'active');
    insert into landing_pages (id, owner_id, product_id, store_id, slug, title, price, currency, status) values ('30000000-0000-4000-8000-000000000001', '${OWNER.id}', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'lampe', 'Lampe', 5000, 'XOF', 'published');`);
});
test("the real checkout keeps the source, works without one, and a strange one never costs an order", async () => {
  const issued = Math.floor(Date.now() / 1000) - 60, token = `${issued}.${(await db.query<{ s: string }>("select checkout_signature('lampe', $1) as s", [issued])).rows[0].s}`;
  const buy = async (phone: string, more: object) => { const id = crypto.randomUUID(); const r = await rpc("place_cod_order", { p_slug: "lampe", p_name: "Awa Diop", p_phone: phone, p_city: "Dakar", p_address: "Rue 10", p_quantity: 1, p_note: "", p_request: id, p_token: token, p_trap: "", ...more }); assert.ok(r.reference, JSON.stringify(r)); return (await db.query<Record<string, string>>("select ad_source, utm_source, utm_campaign, utm_content from orders where id = $1", [id])).rows[0]; };
  assert.deepEqual(await buy("77 845 19 26", { p_source: { ad: " facebook ", source: "fb", campaign: "Noël", content: "v1" } }), { ad_source: "facebook", utm_source: "fb", utm_campaign: "Noël", utm_content: "v1" });
  const none = { ad_source: "", utm_source: "", utm_campaign: "", utm_content: "" };
  assert.deepEqual(await buy("77 845 19 27", {}), none, "the version online today sends nothing, and the last buyer's source does not leak into this order");
  assert.deepEqual(await buy("77 845 19 28", { p_source: { ad: null } }), none); assert.deepEqual(await buy("77 845 19 29", { p_source: { ad: "a".repeat(5000) } }), none); assert.equal((await buy("77 845 19 30", { p_source: { ad: "b".repeat(300) } })).ad_source.length, 120);
});
test("a landing page says which shop it belongs to, so the shop's pages share the source", async () => {
  const shop = async () => (await rpc("public_page", { p_slug: "lampe" })).shop;
  assert.equal(await shop(), "10000000-0000-4000-8000-000000000001"); await db.exec(`insert into storefronts (owner_id, store_id, slug) values ('${OWNER.id}', '10000000-0000-4000-8000-000000000001', 'boutique-b')`); assert.doesNotMatch(await shop(), /boutique/, "a shop that is not open stays unnamed");
  await db.exec("alter table storefronts disable trigger user; update storefronts set status = 'published'; alter table storefronts enable trigger user"); assert.equal(await shop(), "boutique-b");
});
test("a visitor cannot reach the inner steps", async () => { for (const [n, a] of [["note_order_source", { p_source: {} }], ["place_cod_order_checked", {}]] as const) assert.ok((await rpc(n, a)).code ?? (await rpc(n, a)).message, n); });
