/** Shop products with no usable photo, read exactly as its public page reads it. Production is never contacted. */
import "./support/app-modules.mjs";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { ANON_KEY, LOCAL_PASSWORD, OWNER, startLocalSupabase } from "./support/local-supabase.ts";

let local: Awaited<ReturnType<typeof startLocalSupabase>>;
let loadProduct: (typeof import("../src/lib/shop/load.ts"))["loadProduct"];
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

before(async () => {
  local = await startLocalSupabase();
  process.env.NEXT_PUBLIC_SUPABASE_URL = local.url;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON_KEY;
  ({ loadProduct } = await import("../src/lib/shop/load.ts"));
  const owner = createClient(local.url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  assert.equal((await owner.auth.signInWithPassword({ email: OWNER.email, password: LOCAL_PASSWORD })).error, null);
  const add = async (table: string, rows: object) => assert.equal((await owner.from(table).insert(rows)).error, null, table);
  await add("stores", { id: id(1), name: "Awa", currency: "XOF" });
  const product = (n: number, slug: string) => ({ id: id(n), name: slug, slug, price: 5000, currency: "XOF", category: "Other", target_country: "Senegal", target_language: "French", target_audience: "Familles" });
  await add("products", [product(2, "sans-photo"), product(3, "avec-photo"), product(4, "photo-abimee")]);
  await add("storefronts", { store_id: id(1), slug: "awa", whatsapp: "+221 77 000 00 00", delivery_note: "Dakar", returns_note: "Refus possible" });
  await add("store_products", [{ store_id: id(1), product_id: id(2), media: [] }, { store_id: id(1), product_id: id(4), media: [{ id: "a", s: "", l: "" }] }, { store_id: id(1), product_id: id(3), media: [{ id: "a", s: `${OWNER.id}/x/a-s.webp`, l: `${OWNER.id}/x/a-l.webp` }] }]);
  assert.equal((await owner.from("storefronts").update({ status: "published" }).eq("store_id", id(1))).error, null);
});
after(() => local.stop());

test("a product without a photo stays out of the shop", async () => {
  assert.equal(await loadProduct("awa", "sans-photo"), null);
});

test("a product whose photo record has no file opens with an empty list, so its page does not crash", async () => {
  assert.deepEqual((await loadProduct("awa", "photo-abimee"))?.images, []);
});

test("a product with a photo keeps it, and an unknown product is still not found", async () => {
  assert.deepEqual((await loadProduct("awa", "avec-photo"))?.images, [`${OWNER.id}/x/a-l.webp`]);
  assert.equal(await loadProduct("awa", "inconnu"), null);
});
