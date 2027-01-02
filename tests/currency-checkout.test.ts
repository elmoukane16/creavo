/**
 * Follows a price through the real migrations (PGlite): product, landing page, checkout and order, for each market.
 */
import { readdirSync, readFileSync } from "node:fs";
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { ordersCsv, summarizeOrders } from "../src/lib/commerce/summary.ts";
import type { Order } from "../src/lib/commerce/types.ts";
import { currencyOf } from "../src/lib/currency.ts";

const SUPABASE_STUB = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id serial primary key, bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant all on all tables in schema storage to anon, authenticated, service_role;
  grant usage on all sequences in schema storage to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`;

const OWNER = "00000000-0000-4000-8000-00000000000a";
const STORE = "00000000-0000-4000-8000-0000000000f3";
const MARKETS = ["Côte d'Ivoire", "Senegal", "Chad", "Zambia", "Tanzania", "DR Congo", "Zimbabwe"];
const db = new PGlite();
const rows = async <T>(sql: string) => (await db.query<T>(sql)).rows;

before(async () => {
  await db.exec(SUPABASE_STUB);
  for (const file of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  await db.exec(`insert into auth.users (id, email) values ('${OWNER}', 'a@test.local'); insert into public.stores (id, owner_id, name, currency) values ('${STORE}', '${OWNER}', 'Shop', 'XOF')`);
});

for (const [i, country] of MARKETS.entries()) {
  test(`${country}: ${currencyOf(country)} is kept from the product to the order`, async () => {
    const currency = currencyOf(country);
    const slug = `market-${i}`;
    const [product] = await rows<{ id: string; currency: string; price: string }>(
      `insert into public.products (owner_id, name, slug, price, currency, category, target_country, target_language, target_audience)
       values ('${OWNER}', 'P${i}', 'p${i}', 20000, '${currency}', 'Home', '${country.replace("'", "''")}', 'French', 'everyone') returning id, currency, price`);
    // The app copies the product's price and currency to the page (landing-pages/pages-view.tsx).
    await db.exec(`insert into public.landing_pages (owner_id, product_id, store_id, slug, title, price, currency, status, published_at)
      values ('${OWNER}', '${product.id}', '${STORE}', '${slug}', 'T', ${product.price}, '${product.currency}', 'published', now())`);

    const [{ page }] = await rows<{ page: { price: number; currency: string } }>(`select public.public_page('${slug}') as page`);
    assert.deepEqual([page.price, page.currency], [20000, currency]);

    const [{ result }] = await rows<{ result: { total: number; currency: string; error?: string } }>(
      `select public.place_cod_order('${slug}', 'Awa N', '+2217700000${10 + i}', 'City', 'Rue 1', 2, '', gen_random_uuid(),
        (select x || '.' || public.checkout_signature('${slug}', x) from (select floor(extract(epoch from now()))::bigint - 20 as x) t), '') as result`);
    assert.equal(result.error, undefined);
    assert.deepEqual([result.total, result.currency], [40000, currency]);

    // The store is set to XOF: the order still keeps what the buyer saw.
    const [order] = await rows<{ total: string; currency: string }>(`select o.total, o.currency from public.orders o join public.landing_pages l on l.id = o.page_id where l.slug = '${slug}'`);
    assert.deepEqual([Number(order.total), order.currency], [40000, currency]);
  });
}

test("reports count each currency on its own, and the export names it", () => {
  const orders = MARKETS.map((country, i) => ({ id: String(i), storeId: null, reference: `R${i}`, customerName: "A", customerContact: "", city: "", address: "",
    productName: "", items: 1, total: 1000 * (i + 1), currency: currencyOf(country), payment: "paid", status: "delivered", orderedOn: "2026-12-31" })) as unknown as Order[];
  const revenue = Object.fromEntries(summarizeOrders(orders).revenue.map((r) => [r.currency, r.total]));
  assert.deepEqual(revenue, { XOF: 3000, XAF: 3000, ZMW: 4000, TZS: 5000, CDF: 6000, USD: 7000 });
  const csv = ordersCsv(orders, []);
  for (const country of MARKETS) assert.ok(csv.includes(currencyOf(country)));
});
