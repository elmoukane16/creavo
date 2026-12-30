/**
 * Applies the real migration files to an in-process Postgres (PGlite) and checks Row Level Security.
 * Only the parts Supabase provides (auth and storage schemas, API roles) are imitated.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { before, describe, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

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

const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const db = new PGlite();

/** Runs a query the way the API would for a signed-in user (or anonymously). */
async function as<T = Record<string, unknown>>(uid: string | null, sql: string): Promise<T[]> {
  await db.exec(`select set_config('test.uid', '${uid ?? ""}', false); set role ${uid ? "authenticated" : "anon"};`);
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec("reset role");
  }
}
const admin = async <T = Record<string, unknown>>(sql: string) => (await db.query<T>(sql)).rows;

const productSql = (name: string, extra = "", values = "") =>
  `insert into public.products (name, slug, price, category, target_country, target_language, target_audience${extra})
   values ('${name}', '${name.toLowerCase()}', 10, 'Home', 'SN', 'fr', 'everyone'${values}) returning id`;

let aliceProduct: string;

before(async () => {
  await db.exec(SUPABASE_STUB);
  const files = readdirSync("supabase/migrations").sort();
  for (let pass = 0; pass < 2; pass++) {
    for (const file of files) await db.exec(readFileSync(`supabase/migrations/${file}`, "utf8"));
  }
  await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values
    ('${ALICE}', 'alice@test.local', '{"full_name":"Alice","role":"admin"}'), ('${BOB}', 'bob@test.local', '{}')`);
  aliceProduct = (await as<{ id: string }>(ALICE, productSql("Lamp")))[0].id;
});

describe("profiles", () => {
  test("are created at sign-up, always with the plain user role", async () => {
    const rows = await admin<{ full_name: string; role: string }>(`select full_name, role from public.profiles where id = '${ALICE}'`);
    assert.deepEqual(rows[0], { full_name: "Alice", role: "user" });
  });
  test("a user can rename themselves but cannot change their role", async () => {
    await as(ALICE, `update public.profiles set full_name = 'Alice B'`);
    await assert.rejects(as(ALICE, `update public.profiles set role = 'admin'`), /permission denied/);
  });
  test("are private to their owner", async () => {
    assert.equal((await as(BOB, "select id from public.profiles")).length, 1);
    assert.equal((await as(null, "select id from public.profiles")).length, 0);
  });
});

describe("isolation between two accounts", () => {
  test("another user cannot read, change or delete a product", async () => {
    assert.equal((await as(BOB, "select id from public.products")).length, 0);
    await as(BOB, "update public.products set name = 'Stolen'");
    await as(BOB, "delete from public.products");
    assert.equal((await as<{ name: string }>(ALICE, "select name from public.products"))[0].name, "Lamp");
  });
  test("another user cannot create rows in someone else's name", async () => {
    await assert.rejects(as(BOB, productSql("Fake", ", owner_id", `, '${ALICE}'`)), /row-level security/);
  });
  test("a product cannot use another user's category", async () => {
    const [category] = await as<{ id: string }>(ALICE, "insert into public.categories (name) values ('Decor') returning id");
    await assert.rejects(as(BOB, productSql("Chair", ", category_id", `, '${category.id}'`)), /products_category_fk/);
    assert.equal((await as(BOB, "select id from public.categories")).length, 0);
  });
  test("a UGC project cannot be attached to another user's product", async () => {
    await admin("insert into public.ai_creators (id, name, gender, age_range, style) values ('c1', 'Demo', 'female', '20-30', 'casual') on conflict do nothing");
    await assert.rejects(
      as(BOB, `insert into public.ugc_projects (product_id, title, creator_id, video_type, language, voice_id, voice_tone, aspect_ratio, duration_sec, background, script_text)
               values ('${aliceProduct}', 't', 'c1', 'v', 'fr', 'v1', 'calm', '9:16', 15, 'studio', 's')`),
      /row-level security/,
    );
  });
  test("storage folders are private to their user", async () => {
    await as(ALICE, `insert into storage.objects (bucket_id, name) values ('product-images', '${ALICE}/p/a.webp')`);
    assert.equal((await as(BOB, "select id from storage.objects")).length, 0);
    await assert.rejects(as(BOB, `insert into storage.objects (bucket_id, name) values ('product-images', '${ALICE}/p/b.webp')`), /row-level security/);
  });
  test("the image bucket is private and limited", async () => {
    const [bucket] = await admin<{ public: boolean; file_size_limit: number }>("select public, file_size_limit from storage.buckets");
    assert.equal(bucket.public, false);
    assert.equal(Number(bucket.file_size_limit), 8 * 1024 * 1024);
  });
});

describe("credits", () => {
  test("users cannot give themselves credits or call the credit functions", async () => {
    await assert.rejects(as(ALICE, `insert into public.credit_accounts (user_id, balance) values ('${ALICE}', 1000)`), /row-level security/);
    await assert.rejects(as(ALICE, `select public.refund_credits('${ALICE}', 100)`), /permission denied/);
    await assert.rejects(as(ALICE, `select public.spend_credits('${BOB}', 1)`), /permission denied/);
    await assert.rejects(as(ALICE, "select * from public.owner_stats()"), /permission denied/);
    await assert.rejects(as(ALICE, "select * from public.ai_usage_summary()"), /permission denied/);
    await assert.rejects(as(ALICE, `insert into public.ai_usage (user_id, feature, provider, status) values ('${ALICE}', 'image', 'x', 'succeeded')`), /row-level security/);
  });
  test("spending never goes below zero, and every change is recorded", async () => {
    await admin(`insert into public.credit_accounts (user_id, balance) values ('${ALICE}', 10)`);
    const spend = async (n: number) => (await admin<{ ok: boolean }>(`select public.spend_credits('${ALICE}', ${n}) as ok`))[0].ok;
    assert.equal(await spend(6), true);
    assert.equal(await spend(6), false);
    await admin(`select public.refund_credits('${ALICE}', 6)`);
    const log = await as<{ amount: number; transaction_type: string }>(ALICE, "select amount, transaction_type from public.credit_transactions order by created_at");
    assert.deepEqual(log.map((r) => [r.transaction_type, r.amount]), [["grant", 10], ["spend", -6], ["refund", 6]]);
    assert.equal((await as(BOB, "select id from public.credit_transactions")).length, 0);
  });
  test("owner statistics count real rows", async () => {
    const [stats] = await admin<{ users: number; products: number; credits_spent: number; credits_granted: number }>("select * from public.owner_stats()");
    assert.deepEqual(
      [Number(stats.users), Number(stats.products), Number(stats.credits_spent), Number(stats.credits_granted)],
      [2, 1, 0, 10],
    );
  });
});

describe("UGC and video projects", () => {
  const ugc = (id: string, product: string) =>
    `insert into public.ugc_projects (id, product_id, title, creator_id, video_type, language, voice_id, voice_tone, aspect_ratio, duration_sec, background, script_text, script_sections)
     values ('${id}', '${product}', 'Ad', 'demo-f-01', 'testimonial', 'fr', 'v1', 'Friendly', '9:16', 30, 'home', '', '{"hook":""}')`;
  const video = (id: string, product: string) =>
    `insert into public.video_projects (id, product_id, title, concept, aspect_ratio, duration_sec, visual_style, motion, music)
     values ('${id}', '${product}', 'Clip', 'showcase', '9:16', 15, 'Minimal', 'pan', 'None')`;
  const UGC = "00000000-0000-4000-8000-0000000000c1";
  const VIDEO = "00000000-0000-4000-8000-0000000000c2";

  test("an owner can create, read and update both kinds", async () => {
    await as(ALICE, ugc(UGC, aliceProduct));
    await as(ALICE, video(VIDEO, aliceProduct));
    await as(ALICE, `update public.video_projects set title = 'Clip 2' where id = '${VIDEO}'`);
    assert.deepEqual(await as(ALICE, "select title from public.video_projects"), [{ title: "Clip 2" }]);
  });
  test("another user or a visitor cannot see, change or create them", async () => {
    for (const table of ["ugc_projects", "video_projects"]) {
      assert.equal((await as(BOB, `select id from public.${table}`)).length, 0);
      assert.equal((await as(null, `select id from public.${table}`)).length, 0);
      assert.equal((await as(BOB, `delete from public.${table} returning id`)).length, 0);
      assert.equal((await as(BOB, `update public.${table} set title = 'x' returning id`)).length, 0);
    }
    await assert.rejects(as(BOB, ugc("00000000-0000-4000-8000-0000000000c3", aliceProduct)), /row-level security/);
    await assert.rejects(as(BOB, video("00000000-0000-4000-8000-0000000000c4", aliceProduct)), /row-level security/);
  });
  test("owner statistics count both kinds", async () => {
    const [stats] = await admin<{ ugc_projects: number }>("select * from public.owner_stats()");
    const [{ n }] = await admin<{ n: number }>("select (select count(*) from public.ugc_projects) + (select count(*) from public.video_projects) as n");
    assert.equal(Number(stats.ugc_projects), Number(n));
  });
  test("are removed with their product", async () => {
    await admin(`delete from public.products where id = '${aliceProduct}'`);
    assert.equal((await admin("select id from public.video_projects")).length, 0);
    assert.equal((await admin("select id from public.ugc_projects")).length, 0);
  });
});

describe("stores, orders and generated assets", () => {
  const STORE = "00000000-0000-4000-8000-0000000000d1";
  const ORDER = "00000000-0000-4000-8000-0000000000d2";
  const order = (id: string, store = "null") =>
    `insert into public.orders (id, store_id, customer_name, total, currency) values ('${id}', ${store}, 'Awa', 25, 'XOF') returning id`;
  const asset = (product: string, project = "null") =>
    `insert into public.generated_assets (product_id, project_id, kind, source, title, external_url)
     values ('${product}', ${project}, 'image', 'image', 'Shot', 'https://example.test/a.png') returning id`;
  let product: string;

  before(async () => {
    product = (await as<{ id: string }>(ALICE, productSql("Chair")))[0].id;
  });

  test("an account starts with no stores, orders or assets", async () => {
    for (const table of ["stores", "orders", "generated_assets"]) {
      assert.equal((await admin(`select * from public.${table}`)).length, 0);
    }
  });
  test("an owner can create and update a store and an order in it", async () => {
    await as(ALICE, `insert into public.stores (id, name) values ('${STORE}', 'Shop')`);
    await as(ALICE, order(ORDER, `'${STORE}'`));
    await as(ALICE, `update public.orders set payment = 'paid', status = 'shipped' where id = '${ORDER}'`);
    assert.deepEqual(await as(ALICE, "select payment, status from public.orders"), [{ payment: "paid", status: "shipped" }]);
    assert.equal((await as(ALICE, asset(product, "gen_random_uuid()"))).length, 1);
  });
  test("another user or a visitor cannot see, change or delete them", async () => {
    for (const table of ["stores", "orders", "generated_assets"]) {
      assert.equal((await as(BOB, `select id from public.${table}`)).length, 0);
      assert.equal((await as(null, `select id from public.${table}`)).length, 0);
      assert.equal((await as(BOB, `delete from public.${table} returning id`)).length, 0);
    }
    assert.equal((await as(BOB, "update public.orders set total = 0 returning id")).length, 0);
    assert.equal((await as(BOB, "update public.stores set name = 'x' returning id")).length, 0);
  });
  test("nobody can attach a record to another user's store or product, or create one in their name", async () => {
    await assert.rejects(as(BOB, order("00000000-0000-4000-8000-0000000000d3", `'${STORE}'`)), /foreign key/);
    await assert.rejects(as(BOB, `insert into public.stores (owner_id, name) values ('${ALICE}', 'x')`), /row-level security/);
    await assert.rejects(as(BOB, asset(product)), /row-level security/);
    await assert.rejects(as(null, order("00000000-0000-4000-8000-0000000000d4")), /row-level security/);
  });
  test("impossible amounts are rejected", async () => {
    await assert.rejects(as(ALICE, "insert into public.orders (customer_name, total, currency) values ('A', -1, 'XOF')"), /check/);
    await assert.rejects(as(ALICE, "insert into public.orders (customer_name, total, items, currency) values ('A', 1, 0, 'XOF')"), /check/);
  });
  test("deleting a store keeps its orders", async () => {
    await as(ALICE, `delete from public.stores where id = '${STORE}'`);
    assert.deepEqual(await as(ALICE, "select store_id from public.orders"), [{ store_id: null }]);
  });
});

describe("COD storefront", () => {
  const PAGE = "00000000-0000-4000-8000-0000000000f1";
  const DRAFT = "00000000-0000-4000-8000-0000000000f2";
  const IMAGE = `${ALICE}/lamp/a.webp`;
  let product: string;
  let n = 0;
  const request = () => `00000000-0000-4000-9000-${String(++n).padStart(12, "0")}`;
  const STORE = "00000000-0000-4000-8000-0000000000f3";
  const token = async (slug: string, secondsAgo = 20) =>
    (await admin<{ t: string }>(`select i || '.' || public.checkout_signature('${slug}', i) as t from (select floor(extract(epoch from now()))::bigint - ${secondsAgo} as i) x`))[0].t;
  const checkout = async (patch: Partial<{ slug: string; name: string; phone: string; city: string; address: string; qty: number; id: string; token: string; trap: string }> = {}) => {
    const c = { slug: "lamp-offer", name: "Awa Ndiaye", phone: "+221 77 000 00 01", city: "Dakar", address: "Rue 10", qty: 2, id: request(), trap: "", ...patch };
    const form = c.token ?? (await token(c.slug));
    const rows = await as<{ result: { reference: string; total: number; currency: string; error?: string } }>(null,
      `select public.place_cod_order('${c.slug}', '${c.name}', '${c.phone}', '${c.city}', '${c.address}', ${c.qty}, '', '${c.id}', '${form}', '${c.trap}') as result`);
    if (rows[0].result.error) throw new Error(rows[0].result.error);
    return rows;
  };
  const publicPage = async (slug: string) =>
    (await as<{ page: Record<string, unknown> | null }>(null, `select public.public_page('${slug}') as page`))[0].page;

  before(async () => {
    product = (await as<{ id: string }>(ALICE, productSql("Fan", ", images", `, '[{"id":"1","path":"${IMAGE}"}]'`)))[0].id;
    await db.exec(`insert into storage.objects (bucket_id, name) values ('product-images', '${IMAGE}'), ('product-images', '${ALICE}/other/b.webp')`);
    await as(ALICE, `insert into public.stores (id, name) values ('${STORE}', 'Alice shop')`);
    await as(ALICE, `insert into public.landing_pages (id, product_id, store_id, slug, title, price, currency, status)
      values ('${PAGE}', '${product}', '${STORE}', 'lamp-offer', 'Lamp offer', 9000, 'XOF', 'published'),
             ('${DRAFT}', '${product}', null, 'lamp-draft', 'Draft', 9000, 'XOF', 'draft')`);
  });

  test("visitors see a published page and nothing else", async () => {
    const page = await publicPage("lamp-offer");
    assert.equal(page?.title, "Lamp offer");
    assert.equal(page?.productName, "Fan");
    assert.deepEqual(page?.images, [IMAGE]);
    assert.ok(!JSON.stringify(page).includes('"ownerId"'));
    assert.equal(await publicPage("lamp-draft"), null);
    for (const table of ["landing_pages", "orders", "customers", "products", "stores"]) {
      assert.equal((await as(null, `select * from public.${table}`)).length, 0, table);
    }
  });

  test("visitors can read only the images of published products", async () => {
    const rows = await as<{ name: string }>(null, "select name from storage.objects");
    assert.deepEqual(rows.map((r) => r.name), [IMAGE]);
  });

  test("another merchant cannot read, change or publish from someone's page or product", async () => {
    assert.equal((await as(BOB, "select id from public.landing_pages")).length, 0);
    assert.equal((await as(BOB, "update public.landing_pages set price = 1 returning id")).length, 0);
    await assert.rejects(as(BOB, `insert into public.landing_pages (product_id, slug, title, price, currency)
      values ('${product}', 'stolen-page', 'x', 1, 'XOF')`), /foreign key/);
  });

  test("checkout stores the order and customer for the page owner, with the price from the page", async () => {
    const [{ result }] = await checkout();
    assert.equal(Number(result.total), 18000);
    assert.equal(result.currency, "XOF");
    const [order] = await as<Record<string, unknown>>(ALICE, `select * from public.orders where reference = '${result.reference}'`);
    assert.equal(order.customer_name, "Awa Ndiaye");
    assert.equal(order.city, "Dakar");
    assert.equal(order.status, "pending");
    assert.equal(order.payment, "unpaid");
    assert.equal(order.source, "checkout");
    assert.equal(order.page_id, PAGE);
    const customers = await as<{ id: string; phone: string }>(ALICE, "select id, phone from public.customers");
    assert.equal(customers.length, 1);
    assert.equal(order.customer_id, customers[0].id);
    assert.equal((await as(BOB, "select id from public.orders")).length, 0);
    assert.equal((await as(BOB, "select id from public.customers")).length, 0);
  });

  test("a repeat order links to the same customer and does not rewrite their details", async () => {
    await checkout({ name: "Someone Else", phone: "+221770000001", city: "Thies", address: "Avenue 2" });
    const customers = await as<{ name: string; city: string }>(ALICE, "select name, city from public.customers");
    assert.deepEqual(customers, [{ name: "Awa Ndiaye", city: "Dakar" }]);
  });

  test("submitting the same form twice makes one order", async () => {
    const id = request();
    const first = await checkout({ phone: "+221770000002", id });
    const again = await checkout({ phone: "+221770000002", id });
    assert.equal(again[0].result.reference, first[0].result.reference);
    assert.equal((await as(ALICE, "select id from public.orders where customer_contact = '+221770000002'")).length, 1);
  });

  test("checkout rejects bad input, unpublished pages and floods", async () => {
    await assert.rejects(checkout({ slug: "lamp-draft" }), /page_unavailable/);
    await assert.rejects(checkout({ name: " " }), /invalid_name/);
    await assert.rejects(checkout({ phone: "12" }), /invalid_phone/);
    await assert.rejects(checkout({ city: "" }), /invalid_city/);
    await assert.rejects(checkout({ address: "" }), /invalid_address/);
    await assert.rejects(checkout({ qty: 0 }), /invalid_quantity/);
    await assert.rejects(checkout({ qty: 11 }), /invalid_quantity/);
    for (let i = 0; i < 3; i++) await checkout({ phone: "+221770000003", address: `Rue ${i}00` });
    await assert.rejects(checkout({ phone: "+221770000003" }), /too_many_orders/);
  });

  test("manual orders with a phone number create and link a customer too", async () => {
    await as(BOB, "insert into public.orders (customer_name, customer_contact, total, currency) values ('Kofi', '0700 11 22 33', 5, 'XOF')");
    const [row] = await as<{ name: string; linked: boolean }>(BOB,
      "select c.name, o.customer_id = c.id as linked from public.orders o join public.customers c on c.id = o.customer_id");
    assert.deepEqual(row, { name: "Kofi", linked: true });
    await as(BOB, "update public.orders set status = 'confirmed'");
    await as(BOB, "update public.orders set status = 'returned'");
  });

  test("a merchant cannot make another user's file public by listing its path", async () => {
    const path = `${ALICE}/other/b.webp`;
    const theirs = (await as<{ id: string }>(BOB, productSql("Copy", ", images", `, '[{"id":"1","path":"${path}"}]'`)))[0].id;
    const shop = (await as<{ id: string }>(BOB, "insert into public.stores (name) values ('Bob shop') returning id"))[0].id;
    await as(BOB, `insert into public.landing_pages (product_id, store_id, slug, title, price, currency, status) values ('${theirs}', '${shop}', 'bob-copy', 'x', 1, 'XOF', 'published')`);
    assert.deepEqual((await publicPage("bob-copy"))?.images, []);
    assert.equal((await as(null, `select name from storage.objects where name = '${path}'`)).length, 0);
    await as(BOB, "delete from public.landing_pages");
  });

  test("a page cannot be published without a store, and checkout orders carry the store", async () => {
    await assert.rejects(as(ALICE, `update public.landing_pages set status = 'published' where id = '${DRAFT}'`), /store_required/);
    await assert.rejects(as(BOB, "insert into public.landing_pages (product_id, slug, title, price, currency, status) select id, 'no-store', 'x', 1, 'XOF', 'published' from public.products limit 1"), /store_required/);
    const [{ result }] = await checkout({ phone: "+221770000010" });
    const [order] = await as<{ store_id: string; seen_at: string | null; flags: string[] }>(ALICE, `select store_id, seen_at, flags from public.orders where reference = '${result.reference}'`);
    assert.deepEqual(order, { store_id: STORE, seen_at: null, flags: [] });
  });

  test("the form token, hidden field and timing are checked on the server", async () => {
    await assert.rejects(checkout({ phone: "+221770000011", trap: "spam" }), /rejected/);
    await assert.rejects(checkout({ phone: "+221770000011", token: "1.abc" }), /expired/);
    await assert.rejects(checkout({ phone: "+221770000011", token: await token("lamp-draft") }), /expired/);
    await assert.rejects(checkout({ phone: "+221770000011", token: await token("lamp-offer", 90000) }), /expired/);
    await assert.rejects(checkout({ phone: "+221770000011", token: await token("lamp-offer", 0) }), /too_fast/);
    await assert.rejects(checkout({ phone: "0000000000" }), /invalid_phone/);
    await assert.rejects(as(null, `select public.checkout_signature('lamp-offer', 1)`), /permission denied/);
    await assert.rejects(as(ALICE, "select * from public.checkout_secret"), /permission denied/);
    await assert.rejects(as(null, `select public.place_cod_order('lamp-offer', 'A B', '+221770000011', 'Dakar', 'Rue 1', 1, '', '${request()}')`), /does not exist/);
    assert.equal((await as(ALICE, "select id from public.orders where customer_contact = '+221770000011'")).length, 0);
  });

  test("the same order filled in again is not duplicated", async () => {
    const first = await checkout({ phone: "+221770000012" });
    const again = await checkout({ phone: "+221 77 000 00 12" });
    assert.equal(again[0].result.reference, first[0].result.reference);
  });

  test("suspicious orders are accepted and marked", async () => {
    await checkout({ phone: "+221770000013" });
    const [{ result }] = await checkout({ phone: "+221770000013", address: "see www.spam.test", token: await token("lamp-offer", 5) });
    const [order] = await as<{ flags: string[] }>(ALICE, `select flags from public.orders where reference = '${result.reference}'`);
    assert.deepEqual(order.flags, ["repeat_phone", "link_in_text", "very_fast"]);
  });

  test("one network address cannot flood a page, and it is never stored readable", async () => {
    await db.exec(`select set_config('request.headers', '{"cf-connecting-ip":"203.0.113.7"}', false)`);
    try {
      for (let i = 0; i < 30; i++) await checkout({ phone: `+22176000${String(i).padStart(4, "0")}` });
      await assert.rejects(checkout({ phone: "+221760009999" }), /too_many_orders/);
      const rows = await as<{ ip_hash: string }>(ALICE, "select distinct ip_hash from public.orders where ip_hash <> ''");
      assert.equal(rows.length, 1);
      assert.match(rows[0].ip_hash, /^[0-9a-f]{64}$/);
    } finally {
      await db.exec(`select set_config('request.headers', '', false)`);
    }
  });

  test("an alert is private and can be marked read only by its owner", async () => {
    const unread = "select id from public.orders where source = 'checkout' and seen_at is null";
    const mine = (await as(ALICE, unread)).length;
    assert.ok(mine > 0);
    assert.equal((await as(BOB, unread)).length, 0);
    assert.equal((await as(BOB, "update public.orders set seen_at = now() where source = 'checkout' returning id")).length, 0);
    await as(ALICE, "update public.orders set seen_at = now() where source = 'checkout'");
    assert.equal((await as(ALICE, unread)).length, 0);
  });

  test("deleting a store takes its pages offline", async () => {
    const shop = (await as<{ id: string }>(ALICE, "insert into public.stores (name) values ('Short lived') returning id"))[0].id;
    await as(ALICE, `insert into public.landing_pages (product_id, store_id, slug, title, price, currency, status) values ('${product}', '${shop}', 'short-lived', 'x', 1, 'XOF', 'published')`);
    await as(ALICE, `delete from public.stores where id = '${shop}'`);
    const [page] = await as<{ status: string; store_id: string | null }>(ALICE, "select status, store_id from public.landing_pages where slug = 'short-lived'");
    assert.deepEqual(page, { status: "draft", store_id: null });
  });

  const fromNetwork = async (ip: string, run: () => Promise<void>) => {
    await db.exec(`select set_config('request.headers', '{"cf-connecting-ip":"${ip}"}', false)`);
    try { await run(); } finally { await db.exec(`select set_config('request.headers', '', false)`); }
  };

  test("repeated refused attempts block that network, and are still counted after the refusal", async () => {
    await fromNetwork("198.51.100.1", async () => {
      for (let i = 0; i < 30; i++) await assert.rejects(checkout({ phone: "1" }), /invalid_phone/);
      await assert.rejects(checkout({ phone: "+221770000020" }), /too_many_attempts/);
    });
    await fromNetwork("198.51.100.2", async () => { await checkout({ phone: "+221770000021", address: "Other 1" }); });
    await assert.rejects(as(null, "select * from public.checkout_failures"), /permission denied/);
    await assert.rejects(as(null, `select public.place_cod_order_core('lamp-offer', 'A B', '+221770000020', 'Dakar', 'Rue 1', 1, '', '${request()}', 'x', '')`), /permission denied/);
  });

  /** Copies the last order from a network, as if it had been placed some time ago. */
  const copies = (n: number, ago: string, tag: string) => admin(`insert into public.orders (id, owner_id, page_id, customer_name, customer_contact, items, total, currency, source, ip_hash, created_at)
    select gen_random_uuid(), o.owner_id, o.page_id, 'Copy ${tag}', '+2217888${tag}' || lpad(g::text, 4, '0'), 1, 1, 'XOF', 'checkout', o.ip_hash, now() - interval '${ago}'
    from (select * from public.orders where ip_hash <> '' order by created_at desc limit 1) o, generate_series(1, ${n}) g`);
  /** A second merchant with their own live page. */
  const otherShop = async () => {
    if ((await admin("select 1 as x from public.landing_pages where slug = 'other-shop'")).length) return;
    const [{ id: theirs }] = await as<{ id: string }>(BOB, productSql("Other lamp"));
    const [{ id: shop }] = await as<{ id: string }>(BOB, "insert into public.stores (name) values ('Other shop') returning id");
    await as(BOB, `insert into public.landing_pages (product_id, store_id, slug, title, price, currency, status) values ('${theirs}', '${shop}', 'other-shop', 'x', 1, 'XOF', 'published')`);
  };

  test("150 orders a day from one network, per merchant, and the count resets after a day", async () => {
    await otherShop();
    await fromNetwork("192.0.2.10", async () => {
      await checkout({ phone: "+221770000040", address: "Day 1" });
      await copies(148, "3 hours", "a");
      await checkout({ phone: "+221770000041", address: "Day 150" });
      await assert.rejects(checkout({ phone: "+221770000042", address: "Day 151" }), /too_many_orders/);
      await checkout({ slug: "other-shop", phone: "+221770000042", address: "Other shop" });
      await admin("update public.orders set created_at = now() - interval '25 hours' where customer_name like 'Copy a%'");
      await checkout({ phone: "+221770000043", address: "Next day" });
    });
  });

  test("one phone number stops at 8 orders a day with a merchant, and can order again a day later", async () => {
    await otherShop();
    const phone = "+221770000080";
    const age = (interval: string) => admin(`update public.orders set created_at = created_at - interval '${interval}' where customer_contact = '${phone}'`);
    // Spread over several hours, so the limit of 3 an hour on one page is not what refuses the ninth.
    for (let i = 1; i <= 8; i++) {
      await checkout({ phone, address: `Daily ${i}` });
      if (i % 3 === 0) await age("2 hours");
    }
    await assert.rejects(checkout({ phone, address: "Daily 9" }), /too_many_orders/);
    await checkout({ slug: "other-shop", phone, address: "Other merchant" });
    await age("25 hours");
    await checkout({ phone, address: "Next day" });
  });

  test("the refused-attempt block lifts after an hour and stays on its own page", async () => {
    await otherShop();
    await fromNetwork("192.0.2.11", async () => {
      for (let i = 0; i < 29; i++) await assert.rejects(checkout({ phone: "1" }), /invalid_phone/);
      await checkout({ phone: "+221770000050", address: "Still allowed" });
      await assert.rejects(checkout({ phone: "1" }), /invalid_phone/);
      await assert.rejects(checkout({ phone: "+221770000051" }), /too_many_attempts/);
      await checkout({ slug: "other-shop", phone: "+221770000051", address: "Other shop 2" });
      await admin("update public.checkout_failures set minute = minute - interval '61 minutes'");
      await checkout({ phone: "+221770000052", address: "After an hour" });
    });
  });

  test("a page still stops at 100 orders an hour, whatever the networks", async () => {
    await otherShop();
    await fromNetwork("192.0.2.12", async () => {
      await checkout({ slug: "other-shop", phone: "+221770000060", address: "Hundred" });
      await copies(100, "30 minutes", "b");
    });
    await fromNetwork("192.0.2.13", async () => {
      await assert.rejects(checkout({ slug: "other-shop", phone: "+221770000061", address: "Too many" }), /too_many_orders/);
      await checkout({ phone: "+221770000061", address: "Another merchant" });
    });
    await admin("delete from public.orders where customer_name like 'Copy %'");
  });

  test("network addresses are forgotten after two days", async () => {
    await admin("update public.orders set created_at = now() - interval '3 days' where ip_hash <> ''");
    await checkout({ phone: "+221770000070", address: "Fresh" });
    assert.equal((await admin("select id from public.orders where ip_hash <> '' and created_at < now() - interval '2 days' and owner_id = (select owner_id from public.landing_pages where slug = 'lamp-offer')")).length, 0);
  });

  test("order history is written by the database, and notes are the merchant's alone", async () => {
    const [{ result }] = await checkout({ phone: "+221770000080", address: "History" });
    const [{ id }] = await as<{ id: string }>(ALICE, `select id from public.orders where reference = '${result.reference}'`);
    await as(ALICE, `update public.orders set status = 'confirmed' where id = '${id}'`);
    await as(ALICE, `update public.orders set status = 'confirmed', city = 'Thies' where id = '${id}'`);
    await as(ALICE, `insert into public.order_events (order_id, kind, detail) values ('${id}', 'note', 'Call after 6pm')`);
    const events = await as<{ kind: string; detail: string }>(ALICE, `select kind, detail from public.order_events where order_id = '${id}' order by created_at`);
    assert.deepEqual(events.map((e) => `${e.kind}:${e.detail}`), ["created:pending", "status:confirmed", "note:Call after 6pm"]);
    assert.equal((await as(BOB, `select id from public.order_events where order_id = '${id}'`)).length, 0);
    await assert.rejects(as(BOB, `insert into public.order_events (order_id, kind, detail) values ('${id}', 'note', 'x')`), /foreign key/);
    await assert.rejects(as(BOB, `insert into public.order_events (order_id, owner_id, kind, detail) values ('${id}', '${ALICE}', 'note', 'x')`), /row-level security/);
    await assert.rejects(as(ALICE, `insert into public.order_events (order_id, kind, detail) values ('${id}', 'status', 'delivered')`), /row-level security/);
    await assert.rejects(as(ALICE, `update public.order_events set detail = 'changed'`), /permission denied/);
    await assert.rejects(as(null, "select * from public.order_events"), /permission denied/);
    await as(ALICE, `delete from public.orders where id = '${id}'`);
    assert.equal((await admin(`select id from public.order_events where order_id = '${id}'`)).length, 0);
  });

  test("a counting phone number is accepted and marked", async () => {
    const [{ result }] = await checkout({ phone: "+221771234567", address: "Odd 1" });
    const [order] = await as<{ flags: string[] }>(ALICE, `select flags from public.orders where reference = '${result.reference}'`);
    assert.ok(order.flags.includes("odd_phone"));
  });

  const device = (uid: string | null, endpoint: string) =>
    as(uid, `select public.save_push_subscription('${endpoint}', '${"p".repeat(87)}', '${"a".repeat(22)}', 'Phone')`);
  const PUSH = "https://fcm.googleapis.com/fcm/send/";

  test("a merchant sees and removes only their own devices", async () => {
    await device(ALICE, PUSH + "alice-1");
    await device(ALICE, PUSH + "alice-2");
    assert.equal((await as(ALICE, "select id from public.push_subscriptions")).length, 2);
    assert.equal((await as(BOB, "select id from public.push_subscriptions")).length, 0);
    assert.equal((await as(BOB, "delete from public.push_subscriptions returning id")).length, 0);
    await assert.rejects(device(null, PUSH + "x"), /permission denied/);
    await assert.rejects(as(BOB, `insert into public.push_subscriptions (owner_id, endpoint, p256dh, auth) values ('${ALICE}', '${PUSH}bob', '${"p".repeat(87)}', '${"a".repeat(22)}')`), /permission denied/);
    for (const bad of ["https://attacker.example/x", "http://fcm.googleapis.com/x", "https://fcm.googleapis.com.attacker.example/x", "https://localhost/x"])
      await assert.rejects(device(ALICE, bad), /violates check constraint/);
    await assert.rejects(as(ALICE, "select * from public.push_config"), /permission denied/);
    await assert.rejects(as(null, "select * from public.push_config"), /permission denied/);
    // The same browser, now signed in as someone else, stops receiving the first merchant's orders.
    await device(BOB, PUSH + "alice-2");
    assert.equal((await as(ALICE, "select id from public.push_subscriptions")).length, 1);
  });

  test("a new checkout order asks the app to notify, and a failure there never loses the order", async () => {
    await db.exec("create schema net; create table net.calls (url text, body jsonb, secret text); create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as 'insert into net.calls values (url, body, headers->>''x-hook-secret''); select 1::bigint'");
    try {
      await checkout({ phone: "+221770000030", address: "Push 1" });
      const calls = await admin<{ url: string; body: { orderId: string }; secret: string }>("select * from net.calls");
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, "https://storavid-wtn2.netlify.app/api/push/notify");
      assert.deepEqual(Object.keys(calls[0].body), ["orderId"]);
      assert.ok(calls[0].secret.length > 30);
      await db.exec("drop table net.calls");
      await checkout({ phone: "+221770000031", address: "Push 2" });
    } finally {
      await db.exec("drop schema net cascade");
    }
  });

  test("unpublishing hides the page and its images", async () => {
    await as(ALICE, `update public.landing_pages set status = 'draft' where id = '${PAGE}'`);
    assert.equal(await publicPage("lamp-offer"), null);
    assert.equal((await as(null, "select name from storage.objects")).length, 0);
    await assert.rejects(checkout(), /page_unavailable/);
  });
});
