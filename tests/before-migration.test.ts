/** If the site is deployed before migration 0012 is applied, everything that worked before must keep working. */
import "./support/app-modules.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { ANON_KEY, LOCAL_PASSWORD, OWNER, startLocalSupabase } from "./support/local-supabase.ts";
import { useClient } from "./support/test-client.ts";

test("the app works on a database without the online shop tables", async (t) => {
  const local = await startLocalSupabase(0, "0011");
  t.after(() => local.stop());
  process.env.NEXT_PUBLIC_SUPABASE_URL = local.url;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON_KEY;
  const owner = createClient(local.url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  assert.equal((await owner.auth.signInWithPassword({ email: OWNER.email, password: LOCAL_PASSWORD })).error, null);
  useClient(owner);
  assert.ok((await owner.from("storefronts").select("slug")).error, "0012 must be missing here");

  const commerce = await import("../src/lib/commerce/repository.ts");
  const { SupabaseProductRepository } = await import("../src/lib/products/supabase-repository.ts");
  const products = new SupabaseProductRepository();
  const store = { id: crypto.randomUUID(), name: "Shop", domain: "", platform: "", currency: "XOF", status: "active" as const };
  await commerce.saveStore(store);
  await commerce.saveOrder({ id: crypto.randomUUID(), storeId: store.id, reference: "A1", customerName: "Awa", customerContact: "", items: 1, total: 10, currency: "XOF", status: "pending", payment: "unpaid", orderedOn: "2026-12-31", city: "", address: "", note: "" });
  const [order] = await commerce.listOrders();
  assert.deepEqual([order.reference, order.orderedOn, order.channel], ["A1", "2026-12-31", undefined]);
  await commerce.saveOrder({ ...order, note: "changed" });

  const input = { images: [], name: "Lamp", description: "", price: 5, compareAtPrice: null, currency: "XOF", features: [], benefits: [], category: "Other", targetCountry: "Senegal", targetLanguage: "French", targetAudience: "All", marketingTone: "Friendly", status: "active" as const };
  const lamp = await products.create(input);
  assert.equal((await products.update(lamp.id, { ...input, price: 6 })).price, 6);
  await commerce.deleteStore(store.id);
  assert.deepEqual([(await commerce.listStores()).length, (await commerce.listOrders())[0].note], [0, "changed"]);
});
