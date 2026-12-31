/** Runs the real migrations on an in-process Postgres and checks the CRM tables, rules and privacy. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { before, describe, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const PLATFORM = `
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
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`;
const ALICE = "00000000-0000-4000-8000-00000000000a";
const BOB = "00000000-0000-4000-8000-00000000000b";
const db = new PGlite();

async function as<T = Record<string, any>>(uid: string | null, sql: string): Promise<T[]> {
  await db.exec(`select set_config('test.uid', '${uid ?? ""}', false); set role ${uid ? "authenticated" : "anon"};`);
  try { return (await db.query<T>(sql)).rows; } finally { await db.exec("reset role"); }
}

const files = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort();
const migration = (f: string) => readFileSync(`supabase/migrations/${f}`, "utf8");
let customer: string;

before(async () => {
  await db.exec(PLATFORM);
  for (const f of files) await db.exec(migration(f));
  await db.exec(`insert into auth.users (id, email) values ('${ALICE}', 'a@test.local'), ('${BOB}', 'b@test.local')`);
  [{ id: customer }] = await as(ALICE, "insert into public.customers (name, phone, phone_key) values ('Awa', '+221 77 100 00 01', 'whatever') returning id") as { id: string }[];
});

describe("CRM database", () => {
  test("the CRM migration can be run again", async () => {
    await db.exec(migration("0013_crm.sql"));
  });

  test("the phone key always comes from the phone digits", async () => {
    const [row] = await as(ALICE, `select phone_key from public.customers where id = '${customer}'`);
    assert.equal(row.phone_key, "221771000001");
  });

  test("the same number typed differently is not a second customer", async () => {
    await assert.rejects(as(ALICE, "insert into public.customers (name, phone, phone_key) values ('Awa 2', '+221-77-100-0001', 'x')"), /duplicate/i);
  });

  test("an order from that number is linked to the customer added by hand", async () => {
    const [order] = await as(ALICE, `insert into public.orders (reference, customer_name, customer_contact, items, total, currency)
      values ('A-1', 'Awa D', '221771000001', 1, 5000, 'XOF') returning customer_id`);
    assert.equal(order.customer_id, customer);
  });

  test("notes belong to their owner", async () => {
    await as(ALICE, `insert into public.customer_notes (customer_id, body) values ('${customer}', 'Call after 6pm')`);
    assert.equal((await as(ALICE, "select * from public.customer_notes")).length, 1);
    assert.equal((await as(BOB, "select * from public.customer_notes")).length, 0);
    assert.equal((await as(BOB, "select * from public.customers")).length, 0);
    assert.equal((await as(null, "select * from public.customer_notes")).length, 0);
  });

  test("another merchant cannot write on this customer", async () => {
    await assert.rejects(as(BOB, `insert into public.customer_notes (customer_id, body) values ('${customer}', 'mine now')`), /foreign key/i);
    await assert.rejects(as(BOB, `insert into public.customer_notes (customer_id, owner_id, body) values ('${customer}', '${ALICE}', 'forged')`), /row-level security/i);
  });

  test("empty notes and too many tags are refused", async () => {
    await assert.rejects(as(ALICE, `insert into public.customer_notes (customer_id, body) values ('${customer}', '   ')`), /check/i);
    const tags = Array.from({ length: 13 }, (_, i) => `'t${i}'`).join(",");
    await assert.rejects(as(ALICE, `update public.customers set tags = array[${tags}] where id = '${customer}'`), /check/i);
  });

  test("deleting a customer removes the notes and keeps the order", async () => {
    await as(ALICE, `delete from public.customers where id = '${customer}'`);
    assert.equal((await as(ALICE, "select * from public.customer_notes")).length, 0);
    const [order] = await as(ALICE, "select customer_id from public.orders where reference = 'A-1'");
    assert.equal(order.customer_id, null);
  });
});
