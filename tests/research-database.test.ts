/** Research on the real migrations: saving, privacy, and the step into Products. */
import "./support/app-modules.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { ANON_KEY, LOCAL_PASSWORD, MERCHANT, OWNER, startLocalSupabase } from "./support/local-supabase.ts";
import { useClient } from "./support/test-client.ts";

async function signIn(url: string, email: string) {
  const client = createClient(url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  assert.equal((await client.auth.signInWithPassword({ email, password: LOCAL_PASSWORD })).error, null);
  return client;
}

test("product research", async (t) => {
  const local = await startLocalSupabase();
  const old = await startLocalSupabase(0, "0013");
  t.after(() => Promise.all([local.stop(), old.stop()]));
  process.env.NEXT_PUBLIC_SUPABASE_URL = local.url;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON_KEY;
  const owner = await signIn(local.url, OWNER.email);
  const other = await signIn(local.url, MERCHANT.email);
  useClient(owner);
  const repo = await import("../src/lib/research/repository.ts");
  const { forCountry, newResearch } = await import("../src/lib/research/draft.ts");
  const { productRepository } = await import("../src/lib/products/index.ts");

  const first = await repo.addResearch({ ...newResearch("Neck massager", "Chad"), price: 20000, solution: "Relaxes the neck", painPoints: ["Too loud", "Weak"], ratings: { problem: 4 } });
  const source = await repo.addSource(first.id, { kind: "demand", finding: "  12 videos  ", url: "https://www.tiktok.com/search?q=a b", seenOn: "2027-01-01" });

  await t.test("comes back as it was saved", async () => {
    const found = (await repo.getResearch(first.id))!;
    assert.deepEqual([found.research.price, found.research.unitCost, found.research.painPoints, found.research.ratings], [20000, null, ["Too loud", "Weak"], { problem: 4 }]);
    assert.deepEqual([found.sources[0].finding, found.sources[0].url, found.sources[0].seenOn], ["12 videos", "https://www.tiktok.com/search?q=a%20b", "2027-01-01"]);
    const [row] = await repo.listResearch();
    assert.deepEqual(row.sources.map((s) => s.kind), ["demand"]);
    assert.equal(await repo.getResearch(crypto.randomUUID()), null);
  });

  await t.test("another merchant can neither read nor write it", async () => {
    assert.deepEqual((await other.from("product_research").select("id")).data, []);
    assert.deepEqual((await other.from("research_sources").select("id")).data, []);
    assert.ok((await other.from("research_sources").insert({ research_id: first.id, kind: "price", finding: "mine now", url: "https://x.test" })).error);
  });

  await t.test("the database refuses links that could run code", async () => {
    assert.ok((await owner.from("research_sources").insert({ research_id: first.id, kind: "price", finding: "abc", url: "javascript:alert(1)" })).error);
  });

  await t.test("becomes one draft product, even when saved twice", async () => {
    const id = await repo.saveToProducts(first);
    assert.equal(await repo.saveToProducts(first), id); // as after a lost answer
    const products = await productRepository.list();
    assert.deepEqual(products.map((p) => [p.id, p.name, p.status, p.currency, p.price, p.targetCountry]), [[id, "Neck massager", "draft", "XAF", 20000, "Chad"]]);
    const { research } = (await repo.getResearch(first.id))!;
    assert.deepEqual([research.productId, research.stage], [id, "chosen"]);
  });

  await t.test("cannot be linked to another merchant's product", async () => {
    const { data } = await other.from("product_research").insert({ name: "Mine", target_country: "Chad", currency: "XAF" }).select("id").single();
    assert.ok((await other.from("product_research").update({ product_id: first.id }).eq("id", data!.id).select("id").single()).error);
  });

  await t.test("deleting the product keeps the research, and deleting the research removes its sources only", async () => {
    const copy = await repo.addResearch(forCountry(first, "Zambia"));
    assert.deepEqual([copy.currency, copy.price], ["ZMW", null]);
    assert.equal((await owner.from("products").delete().eq("id", first.id)).error, null);
    assert.equal((await repo.getResearch(first.id))!.research.productId, null);
    await repo.deleteResearch(first.id);
    assert.deepEqual((await owner.from("research_sources").select("id").eq("id", source.id)).data, []);
    assert.deepEqual((await repo.listResearch()).map((r) => r.id), [copy.id]);
  });

  await t.test("says so when the database has not been updated yet", async () => {
    useClient(await signIn(old.url, OWNER.email));
    await assert.rejects(repo.listResearch(), /needs a database update/);
    await old.db.exec(readFileSync("supabase/migrations/0014_product_research.sql", "utf8"));
    await old.db.exec(readFileSync("supabase/migrations/0014_product_research.sql", "utf8")); // safe to run again
    assert.deepEqual(await repo.listResearch(), []);
  });
});
