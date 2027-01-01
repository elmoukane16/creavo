/** The modules together, on the real migrations: shop and landing page orders, customers, notes and CSV. Local only. */
import "./support/app-modules.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { ANON_KEY, LOCAL_PASSWORD, MERCHANT, OWNER, startLocalSupabase } from "./support/local-supabase.ts";
import { useClient } from "./support/test-client.ts";

test("one buyer, two channels, one customer record", async (t) => {
  const local = await startLocalSupabase();
  t.after(() => local.stop());
  process.env.NEXT_PUBLIC_SUPABASE_URL = local.url;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON_KEY;
  const client = () => createClient(local.url, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const signIn = async (email: string) => { const c = client(); assert.equal((await c.auth.signInWithPassword({ email, password: LOCAL_PASSWORD })).error, null); return c; };
  const [owner, other, visitor] = [await signIn(OWNER.email), await signIn(MERCHANT.email), client()];
  useClient(owner);
  const crm = await import("../src/lib/crm/repository.ts");
  const { customersCsv, readCustomerCsv } = await import("../src/lib/crm/csv.ts");
  const { joinCustomers, inSegment } = await import("../src/lib/crm/summary.ts");
  const commerce = await import("../src/lib/commerce/repository.ts");

  // Typed by the merchant before any order; the orders below must find this record.
  await crm.addCustomer({ name: "Awa Ndiaye", phone: "+221 77 000 00 01", email: "", city: "", address: "", tags: ["VIP"] });
  await assert.rejects(crm.addCustomer({ name: "Awa again", phone: "+221-770000001", email: "", city: "", address: "", tags: [] }), /already in your list/);

  const insert = async (table: string, row: object) => assert.equal((await owner.from(table).insert(row)).error, null, table);
  const [store, press, lamp] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
  await insert("stores", { id: store, name: "Shop", currency: "XOF" });
  for (const [id, name, price] of [[press, "Press", 5000], [lamp, "Lamp", 8000]]) await insert("products", { id, name, slug: String(name).toLowerCase(), price, currency: "XOF", category: "Other", target_country: "Senegal", target_language: "French", target_audience: "All" });
  await insert("storefronts", { store_id: store, slug: "shop", phone: "+221 33 000 00 00", delivery_note: "2 days", returns_note: "At the door" });
  for (const product_id of [press, lamp]) await insert("store_products", { store_id: store, product_id, media: [{ id: "a", s: "x", l: "y" }] });
  assert.equal((await owner.from("storefronts").update({ status: "published" }).eq("store_id", store)).error, null);
  await insert("landing_pages", { product_id: press, store_id: store, slug: "press", title: "Press", price: 4500, currency: "XOF", status: "published" });

  const token = async (scope: string) => (await local.db.query<{ t: string }>("select i || '.' || public.checkout_signature($1, i) as t from (select floor(extract(epoch from now()))::bigint - 20 as i) x", [scope])).rows[0].t;
  const buyer = { p_name: "Awa N.", p_phone: "+221770000001", p_city: "Dakar", p_address: "Rue 10", p_note: "", p_trap: "" };
  const shop = await visitor.rpc("place_store_order", { ...buyer, p_slug: "shop", p_lines: [{ id: press, quantity: 2 }, { id: lamp, quantity: 1 }], p_total: 18000, p_request: crypto.randomUUID(), p_token: await token("store:shop") });
  const page = await visitor.rpc("place_cod_order", { ...buyer, p_slug: "press", p_quantity: 1, p_request: crypto.randomUUID(), p_token: await token("press") });
  assert.ok(shop.data?.reference && page.data?.reference, JSON.stringify([shop, page]));

  const customers = await crm.listCrmCustomers();
  assert.deepEqual(customers.map((c) => [c.name, c.city, c.tags]), [["Awa Ndiaye", "Dakar", ["VIP"]]]);
  const shopOrder = (await commerce.listOrders()).find((o) => o.channel === "store")!;
  await commerce.saveOrder({ ...shopOrder, status: "delivered", payment: "paid" });
  assert.equal((await commerce.listOrderItems(shopOrder.id)).length, 2);

  const rows = joinCustomers(await crm.listCrmCustomers(), await crm.listCrmOrders());
  assert.deepEqual([rows[0].stats.orders.length, rows[0].stats.delivered, rows[0].stats.paid], [2, 1, [{ currency: "XOF", total: 18000 }]]);
  assert.ok(rows[0].stats.orders.some((o) => o.productName === "Press + 1 more") && inSegment(rows[0], "multiple", "2026-12-31") && rows[0].stats.orders.filter((o) => o.channel === "store").length === 1);

  await crm.addNote(customers[0].id, "call", " Will pay cash ");
  await crm.updateCustomer({ ...customers[0], followUpOn: "2027-01-05", followUpNote: "Ask about the lamp" });
  assert.deepEqual((await crm.listNotes(customers[0].id)).map((n) => [n.kind, n.body]), [["call", "Will pay cash"]]);
  assert.equal((await crm.getCrmCustomer(customers[0].id))?.followUpOn, "2027-01-05");

  // The exported file comes back in without copies or overwriting; only the new person is added.
  const file = `${customersCsv(rows)}\r\n"=cmd","+221 70 111 22 33","","","","new"`;
  const read = readCustomerCsv(file);
  assert.equal(await crm.importCustomers(read.customers), 1);
  const after = await crm.listCrmCustomers();
  assert.deepEqual([after.length, after.find((c) => c.id === customers[0].id)?.followUpNote], [2, "Ask about the lamp"]);

  useClient(other);
  assert.deepEqual([await crm.listCrmCustomers(), await crm.listCrmOrders(), await crm.listNotes(customers[0].id)], [[], [], []]);
  await assert.rejects(crm.addNote(customers[0].id, "note", "intruder"));
});
