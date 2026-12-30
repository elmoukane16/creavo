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
