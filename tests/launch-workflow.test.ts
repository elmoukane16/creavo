/**
 * The whole saving workflow through the app's real repositories and the real Supabase library,
 * against the local stand-in (real migrations and Row Level Security, in memory). Production is never contacted.
 */
import "./support/app-modules.mjs";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DAILY_LIMITS, runAiFeature } from "../src/lib/server/entitlements.ts";
import { creditStore } from "../src/lib/server/supabase.ts";
import { ANON_KEY, LOCAL_PASSWORD, MERCHANT, OWNER, SERVICE_KEY, startLocalSupabase } from "./support/local-supabase.ts";
import { useClient } from "./support/test-client.ts";

let local: Awaited<ReturnType<typeof startLocalSupabase>>;
let owner: SupabaseClient;
let merchant: SupabaseClient;
let visitor: SupabaseClient;
type Modules = typeof import("../src/lib/launch/save.ts") & typeof import("../src/lib/launch/draft.ts") & typeof import("../src/lib/launch/duplicates.ts");
let launch: Modules;
let deps: import("../src/lib/launch/save.ts").LaunchDeps;
const STORE = "00000000-0000-4000-8000-0000000000c1";
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

before(async () => {
  local = await startLocalSupabase();
  process.env.NEXT_PUBLIC_SUPABASE_URL = local.url;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON_KEY;
  const client = () => createClient(local.url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const signedIn = async (email: string) => {
    const c = client();
    const { error } = await c.auth.signInWithPassword({ email, password: LOCAL_PASSWORD });
    assert.equal(error, null);
    return c;
  };
  [owner, merchant, visitor] = [await signedIn(OWNER.email), await signedIn(MERCHANT.email), client()];
  // Loaded only now: the app reads the Supabase address when its modules load.
  const [{ SupabaseProductRepository }, { SupabaseAssetRepository }, { savePage }, ...parts] = await Promise.all([
    import("../src/lib/products/supabase-repository.ts"), import("../src/lib/assets/supabase-repository.ts"), import("../src/lib/storefront/repository.ts"),
    import("../src/lib/launch/save.ts"), import("../src/lib/launch/draft.ts"), import("../src/lib/launch/duplicates.ts"),
  ]);
  launch = Object.assign({}, ...parts);
  deps = { products: new SupabaseProductRepository(), assets: new SupabaseAssetRepository(), savePage, ownerId: OWNER.id };
});
after(() => local.stop());

const count = async (c: SupabaseClient, table: string) => (await c.from(table).select("*")).data!.length;
const plan = (over = {}) => {
  const draft = { ...launch.emptyLaunch, name: "Citrus Press", description: "A press.", category: "Home & Kitchen", price: "5000", currency: "XOF", targetCountry: "Senegal", targetLanguage: "French", targetAudience: "Families", angles: ["Breakfast"], productLink: "https://example.com/p", images: [{ id: "img_1", name: "press.png", size: 68, type: "image/png", url: PNG }] };
  return { input: launch.toProductInput(draft), updateId: null, storeId: STORE, page: { headline: "Du jus frais", faq: [{ q: "Q", a: "A" }] }, assets: launch.toAssets(draft, new Set(["angles"])), ...over };
};

test("product launch, from save to order, on the real database rules", async (t) => {
  useClient(owner);
  assert.equal((await owner.from("stores").insert({ id: STORE, name: "Test store", currency: "XOF" })).error, null);
  const progress = launch.newProgress();

  await t.test("a failed page leaves the product safe, and a retry completes it once", async () => {
    local.failing.add("POST landing_pages");
    const problems = await launch.saveLaunch(plan(), progress, deps);
    assert.ok(problems.length === 1 && problems[0].startsWith("Landing page"));
    local.failing.clear();
    assert.deepEqual(await launch.saveLaunch(plan(), progress, deps), []);
    assert.deepEqual([await count(owner, "products"), await count(owner, "landing_pages"), await count(owner, "generated_assets")], [1, 1, 3]);
  });

  await t.test("a save whose answer was lost does not create a second product", async () => {
    await launch.saveLaunch(plan(), { ...progress, product: null, page: null, savedAssets: new Set() }, deps);
    assert.deepEqual([await count(owner, "products"), await count(owner, "landing_pages"), await count(owner, "generated_assets")], [1, 1, 3]);
    const [saved] = await deps.products.get(progress.productId).then((p) => p!.images);
    assert.equal((await fetch(saved.url)).status, 200);
  });

  await t.test("the saved product is recognised, and updating it adds no second one", async () => {
    const all = [(await deps.products.get(progress.productId))!];
    assert.equal(launch.findDuplicates(plan().input, all)[0]?.reason, "Same photo");
    assert.deepEqual(await launch.saveLaunch(plan({ updateId: progress.productId, input: { ...plan().input, price: 6000 } }), launch.newProgress(), deps), []);
    assert.equal(await count(owner, "products"), 1);
    assert.equal((await deps.products.get(progress.productId))!.price, 6000);
  });

  await t.test("an approved product joins the shop once, keeping the settings it has there", async () => {
    const { addToShop } = await import("../src/lib/shop/media.ts");
    assert.equal((await owner.from("storefronts").insert({ store_id: STORE, slug: "test-shop" })).error, null);
    const start = () => ({ ...launch.newProgress(), productId: progress.productId });
    const inShop = plan({ updateId: progress.productId, shopStoreId: STORE });
    assert.deepEqual(await launch.saveLaunch(inShop, start(), { ...deps, addToShop: async () => { throw new Error("offline"); } }), ["Online shop: offline"]);
    const again = start();
    assert.deepEqual(await launch.saveLaunch(inShop, again, { ...deps, addToShop }), []);
    assert.equal(again.inShop, true);
    await owner.from("store_products").update({ featured: true }).eq("store_id", STORE);
    await launch.saveLaunch(inShop, start(), { ...deps, addToShop });
    const { data } = await owner.from("store_products").select("*");
    assert.deepEqual(data!.map((e) => [e.product_id, e.featured, e.media]), [[progress.productId, true, []]]);
  });

  await t.test("another merchant sees none of it and cannot overwrite it", async () => {
    for (const table of ["products", "landing_pages", "generated_assets", "stores"]) assert.equal(await count(merchant, table), 0, table);
    useClient(merchant);
    await assert.rejects(launch.saveLaunch(plan({ storeId: null }), { ...launch.newProgress(), productId: progress.productId }, { ...deps, ownerId: MERCHANT.id }));
    useClient(owner);
    assert.equal((await deps.products.get(progress.productId))!.ownerId, OWNER.id);
  });

  await t.test("buyers cannot see the page until it is published; then an order reaches Orders", async () => {
    const page = progress.page!;
    assert.equal((await visitor.rpc("public_page", { p_slug: page.slug })).data, null);
    assert.equal((await owner.from("landing_pages").update({ status: "published", published_at: new Date().toISOString() }).eq("id", page.id)).error, null);
    const shown = (await visitor.rpc("public_page", { p_slug: page.slug })).data;
    assert.deepEqual([shown.headline, shown.price, shown.currency, shown.images.length], ["Du jus frais", 5000, "XOF", 1]);
    for (const hidden of ["Breakfast", "example.com"]) assert.ok(!JSON.stringify(shown).includes(hidden), hidden);
    const { data: token } = await visitor.rpc("checkout_token", { p_slug: page.slug });
    await new Promise((r) => setTimeout(r, 4_000)); // the spam protection refuses forms sent within seconds
    const { data: placed, error } = await visitor.rpc("place_cod_order", {
      p_slug: page.slug, p_name: "Awa Test", p_phone: "+221 77 000 00 01", p_city: "Dakar", p_address: "Rue 1", p_quantity: 2, p_note: "", p_request: crypto.randomUUID(), p_token: token, p_trap: "",
    });
    assert.equal(error, null);
    assert.equal(Number(placed.total), 10_000);
    const orders = (await owner.from("orders").select("*")).data!;
    assert.deepEqual(orders.map((o) => [o.product_name, o.source, o.currency, o.store_id]), [["Citrus Press", "checkout", "XOF", STORE]]);
    assert.deepEqual([await count(owner, "customers"), await count(merchant, "orders")], [1, 0]);
  });
});

test("the daily analysis limit counts real usage records", async () => {
  const store = creditStore({ url: local.url, anonKey: ANON_KEY, serviceKey: SERVICE_KEY });
  const use = () => runAiFeature({ session: { userId: MERCHANT.id, email: "" }, ownerId: OWNER.id, feature: "product-analysis", provider: "stand-in", store, run: async () => 1, describe: () => ({ externalId: "consent-test", costUsd: 0 }) });
  for (let i = 0; i < DAILY_LIMITS["product-analysis"]!; i++) assert.ok((await use()).ok);
  const over = await use();
  assert.ok(!over.ok && over.error === "daily_limit");
});
