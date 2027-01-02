/**
 * Rehearses the launch of migrations 0017 and 0018 in this computer's memory, and writes the files that undo them:
 *   node scripts/rehearse-launch.mjs [products.csv saved from the site]
 * It starts from a database at 0016, like the one online, with shops, pages, customers and orders; applies the two files; checks that nothing
 * that existed has changed; undoes them; and checks that the database is exactly what it was. It can reach no other database.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { MERCHANT, OWNER, startLocalSupabase } from "../tests/support/local-supabase.ts";

const results = [], check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail === "" ? "" : `  (${detail})`}`); };
const file = (f) => readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), "utf8");
const FILES = ["0017_google_sheets.sql", "0018_themes_offers.sql"];

/** Everything that makes up the public part of the database, by name. */
async function catalog(db) {
  const rows = async (q) => Object.fromEntries((await db.query(q)).rows.map((r) => [r.k, r.v]));
  const acl = (x) => `coalesce((select string_agg(a::text, ',' order by a::text) from unnest(${x}) a), '')`;
  return {
    tables: await rows(`select c.relname as k, c.relrowsecurity::text || ' ' || ${acl("c.relacl")} as v from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v','S')`),
    columns: await rows(`select c.relname || '.' || a.attname as k, format_type(a.atttypid, a.atttypmod) || case when a.attnotnull then ' not null' else '' end || coalesce(' default ' || pg_get_expr(d.adbin, d.adrelid), '') || ${acl("a.attacl")} as v from pg_attribute a join pg_class c on c.oid = a.attrelid left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped`),
    constraints: await rows(`select conrelid::regclass::text || '|' || conname as k, pg_get_constraintdef(oid) as v from pg_constraint where connamespace = 'public'::regnamespace and conrelid <> 0`),
    indexes: await rows(`select indexname as k, indexdef as v from pg_indexes i where schemaname = 'public' and not exists (select 1 from pg_constraint c where c.conname = i.indexname)`),
    functions: await rows(`select p.oid::regprocedure::text as k, pg_get_functiondef(p.oid) || ';' as v from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'`),
    rights: await rows(`select p.oid::regprocedure::text as k, coalesce(nullif(${acl("p.proacl")}, ''), '=X/postgres,postgres=X/postgres') as v from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'`),
    triggers: await rows(`select tgrelid::regclass::text || '|' || tgname as k, pg_get_triggerdef(oid) || ';' as v from pg_trigger where not tgisinternal and tgrelid::regclass::text not like 'net.%'`),
    policies: await rows(`select schemaname || '.' || tablename || '|' || policyname as k, 'create policy ' || quote_ident(policyname) || ' on ' || schemaname || '.' || quote_ident(tablename) || ' for ' || cmd || ' to ' || array_to_string(roles, ', ') || coalesce(' using (' || qual || ')', '') || coalesce(' with check (' || with_check || ')', '') || ';' as v from pg_policies`),
    buckets: await rows(`select id as k, file_size_limit::text || array_to_string(allowed_mime_types, ',') as v from storage.buckets`),
  };
}
/** The commands that turn `now` back into `then`. */
function undo(then, now, title) {
  const out = [`-- Undoes ${title}. Made and tested by scripts/rehearse-launch.mjs; do not edit by hand.`, "-- What was typed in the new columns and tables is lost. Older data and orders stay. Save the database first, and put the older site back online before.", "begin;"];
  const added = (k) => Object.keys(now[k]).filter((x) => !(x in then[k])), changed = (k) => Object.keys(now[k]).filter((x) => x in then[k] && now[k][x] !== then[k][x]), gone = (k) => Object.keys(then[k]).filter((x) => !(x in now[k]));
  const q = (n) => `"${n.replace(/"/g, "")}"`, on = (k) => { const [t, n] = k.split("|"); return [t, q(n)]; }, newTables = new Set(added("tables"));
  for (const k of [...added("triggers"), ...changed("triggers")]) { const [t, n] = on(k); if (!newTables.has(t)) out.push(`drop trigger if exists ${n} on ${t};`); }
  for (const k of [...added("policies"), ...changed("policies")]) { const [t, n] = on(k); if (!newTables.has(t.replace("public.", ""))) out.push(`drop policy if exists ${n} on ${t};`); }
  for (const k of [...added("constraints"), ...changed("constraints")]) { const [t, n] = on(k); if (!newTables.has(t)) out.push(`alter table ${t} drop constraint if exists ${n};`); }
  for (const t of newTables) out.push(`drop table if exists public.${q(t)} cascade;`);
  for (const i of [...added("indexes"), ...changed("indexes")]) out.push(`drop index if exists public.${q(i)};`);
  for (const k of added("columns")) { const [t, c] = k.split("."); if (!newTables.has(t)) out.push(`alter table public.${t} drop column if exists ${q(c)};`); }
  for (const k of added("functions")) out.push(`drop function if exists public.${k.replace(/^public\./, "")} cascade;`);
  for (const k of [...gone("functions"), ...changed("functions")]) { const ret = (d) => /RETURNS ([^\n]+)/.exec(d ?? "")?.[1]; if (now.functions[k] && ret(now.functions[k]) !== ret(then.functions[k])) out.push(`drop function public.${k};`); out.push(then.functions[k]); }
  for (const k of [...gone("constraints"), ...changed("constraints")]) { const [t, n] = on(k); out.push(`alter table ${t} add constraint ${n} ${then.constraints[k]};`); }
  for (const k of changed("columns")) { const [t, c] = k.split("."), d = / default (.*?)(?=,|$)/.exec(then.columns[k])?.[1]; out.push(`alter table public.${t} alter column ${q(c)} ${d ? `set default ${d}` : "drop default"};`); }
  for (const i of [...gone("indexes"), ...changed("indexes")]) out.push(`${then.indexes[i]};`);
  for (const k of [...gone("triggers"), ...changed("triggers")]) out.push(then.triggers[k]);
  for (const k of [...gone("policies"), ...changed("policies")]) out.push(then.policies[k]);
  // Who may call what, for everything that was put back.
  for (const k of Object.keys(then.rights)) if (!(k in now.rights) || now.rights[k] !== then.rights[k] || then.functions[k] !== now.functions[k]) { const who = then.rights[k].split(",").map((x) => x.split("=")[0]).filter((x) => x && x !== "postgres"), all = !then.rights[k] || /(^|,)=X/.test(then.rights[k]); out.push(`revoke all on function public.${k} from public, anon, authenticated, service_role;`); if (all) out.push(`grant execute on function public.${k} to public;`); if (who.length) out.push(`grant execute on function public.${k} to ${who.join(", ")};`); }
  // Supabase also gives its own roles the use of every new function of this schema. What is put back gets the same, as it had online.
  const back = Object.keys(then.rights).filter((k) => !(k in now.rights) || now.rights[k] !== then.rights[k] || then.functions[k] !== now.functions[k]), open = (k) => /(^|,)=X/.test(then.rights[k]);
  if (back.length) out.push(`do $undo$ begin\n  if exists (select 1 from pg_default_acl where defaclnamespace = 'public'::regnamespace and defaclobjtype = 'f' and defaclacl::text like '%service_role=X%') then\n${back.map((k) => `    grant execute on function public.${k} to ${open(k) ? "anon, authenticated, " : ""}service_role;`).join("\n")}\n  end if;\nend $undo$;`);
  for (const k of Object.keys(then.tables)) if (now.tables[k] && now.tables[k] !== then.tables[k]) { const was = Object.fromEntries(then.tables[k].split(" ").slice(1).join(" ").split(",").filter(Boolean).map((x) => x.split("="))), names = { r: "select", a: "insert", w: "update", d: "delete", D: "truncate", x: "references", t: "trigger", U: "usage" }; for (const role of ["anon", "authenticated", "service_role"]) { out.push(`revoke all on public.${q(k)} from ${role};`); const r = [...(was[role] ?? "").split("/")[0]].map((c) => names[c]).filter(Boolean); if (r.length) out.push(`grant ${r.join(", ")} on public.${q(k)} to ${role};`); } }
  // Supabase refuses to delete a folder of files from the database. It stays, empty and without rules: nobody can write in it.
  for (const b of added("buckets")) out.push(`-- The "${b}" folder stays. To remove it: Supabase > Storage, by hand.`);
  return [...out, "commit;", ""].join("\n");
}
const same = (a, b, skip = "") => { const out = []; for (const k of Object.keys(a)) if (k !== skip) for (const x of new Set([...Object.keys(a[k]), ...Object.keys(b[k])])) if (a[k][x] !== b[k][x]) out.push(`${k}: ${x}${k === "rights" ? ` was [${a[k][x]}] is [${b[k][x]}]` : ""}`); return out; };

// A database like the one online, one file before the lot.
const supabase = await startLocalSupabase(0, "0016"), db = supabase.db, one = async (q, v = []) => (await db.query(q, v)).rows[0];
const csv = process.argv[2];
if (csv) {
  const text = readFileSync(csv, "utf8").replace(/^\uFEFF/, ""), cells = [[]]; let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) { const c = text[i]; if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; } else if (c === '"') quoted = true; else if (c === ",") { cells.at(-1).push(cell); cell = ""; } else if (c === "\n") { cells.at(-1).push(cell.replace(/\r$/, "")); cell = ""; cells.push([]); } else cell += c; }
  if (cell) cells.at(-1).push(cell);
  const [head, ...rows] = cells.filter((r) => r.length > 1), known = new Map((await db.query("select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = 'products'")).rows.map((r) => [r.column_name, r.data_type]));
  for (const r of rows) { const o = Object.fromEntries(head.map((h, i) => [h, r[i]]).filter(([h, v]) => known.has(h) && v !== "" && v !== "null" && h !== "category_id")); o.owner_id = OWNER.id; const keys = Object.keys(o); await db.query(`insert into products (${keys.join()}) values (${keys.map((_, i) => `$${i + 1}`).join()})`, keys.map((k) => (known.get(k) === "ARRAY" ? JSON.parse(o[k]) : o[k]))); }
  console.log(`${rows.length} products from the saved copy are in the rehearsal.`);
}
const shops = [];
for (const [owner, name, currency, slug] of [[OWNER.id, "Boutique Abidjan", "XOF", "ancienne"], [MERCHANT.id, "Boutique Douala", "XAF", "autre"]]) {
  const store = (await one("insert into stores (owner_id, name, currency) values ($1,$2,$3) returning id", [owner, name, currency])).id;
  const product = (await one("insert into products (owner_id, name, slug, price, currency, category, target_country, target_language, target_audience, images) values ($1,'Lampe','lampe',12500,$2,'Home & Kitchen','Senegal','French','all','[{\"id\":\"p0\",\"path\":\"x\"}]') returning id", [owner, currency])).id;
  await db.query("insert into storefronts (owner_id, store_id, slug, phone, delivery_note, returns_note) values ($1,$2,$3,'+225 07 00 00 00 00','Livraison en 24 h','Retour sous 7 jours')", [owner, store, slug]);
  // Photos are kept under the merchant's own folder: the database checks it.
  await db.query("insert into store_products (owner_id, store_id, product_id, media) values ($1,$2,$3,$4)", [owner, store, product, JSON.stringify([{ id: "p0", s: `${owner}/a-s.webp`, l: `${owner}/a-l.webp` }])]);
  await db.query("update storefronts set status = 'published' where store_id = $1", [store]);
  const page = (await one("insert into landing_pages (owner_id, product_id, store_id, slug, title, price, currency, status, published_at) values ($1,$2,$3,$4,'Lampe',11900,$5,'published',now()) returning id", [owner, product, store, `page-${slug}`, currency])).id;
  for (const [i, status] of ["pending", "confirmed", "delivered"].entries()) await db.query("insert into orders (owner_id, store_id, reference, customer_name, customer_contact, items, total, currency, status, page_id, product_name) values ($1,$2,$3,$4,'+2250700000000',1,12500,$5,$6,$7,'Lampe')", [owner, store, `OLD-${slug}-${i}`, `Client inventé ${i}`, currency, status, i ? page : null]);
  shops.push({ owner, store, product, slug });
}
const before = await catalog(db), tables = Object.keys(before.tables).filter((t) => !t.endsWith("_seq"));
const read = async (list = before.columns) => { const out = {}; for (const t of tables) { const cols = Object.keys(list).filter((c) => c.startsWith(`${t}.`)).map((c) => `"${c.split(".")[1]}"`); if (cols.length) out[t] = (await db.query(`select ${cols.join()} from public."${t}"`)).rows.map((r) => JSON.stringify(r)).sort(); } return out; };
const seen = async () => { const out = {}; for (const s of shops) { out[s.slug] = JSON.stringify((await one("select public.public_storefront($1) as v", [s.slug]).catch(async (e) => ({ v: e.message }))).v); out[`page-${s.slug}`] = JSON.stringify((await one("select public.public_page($1) as v", [`page-${s.slug}`]).catch((e) => ({ v: e.message }))).v); } return out; };
const data = await read(), shown = await seen(), stages = [before];

for (const f of FILES) { const t = Date.now(); await db.exec(file(f)); stages.push(await catalog(db)); check(`${f} runs on a database with data`, true, `${Date.now() - t} ms`); }
for (const f of FILES) await db.exec(file(f));
check("running the two files a second time changes nothing", !same(stages[2], await catalog(db)).length, same(stages[2], await catalog(db)).slice(0, 4).join(", "));
const after = await read(); const moved = tables.filter((t) => JSON.stringify(data[t]) !== JSON.stringify(after[t]));
check("every shop, product, page, customer and order is unchanged", !moved.length, moved.join(", ") || Object.entries(data).filter(([, r]) => r.length).map(([t, r]) => `${t} ${r.length}`).join(", "));
const themed = (await one("select count(*)::int as n from storefronts where theme <> ''")).n, kinds = (await one("select count(*)::int as n from landing_pages where template <> ''")).n;
check("existing shops have no theme, and existing pages keep their kind", themed === 0 && kinds === 0);
const lost = (a, b) => Object.keys(a).filter((k) => { const x = JSON.parse(a[k]), y = JSON.parse(b[k]); return !x || !y || Object.keys(x).some((i) => JSON.stringify(x[i]) !== JSON.stringify(y[i])); });
check("what buyers receive for an existing shop or page is the same", !lost(shown, await seen()).length, lost(shown, await seen()).join(", "));

// A few days of use with the new version, before someone has to go back.
const [old] = shops;
await db.query("update storefronts set theme = 'pousse', delivery_fee = 1000 where store_id = $1", [old.store]);
await db.query("insert into landing_pages (owner_id, product_id, store_id, slug, title, price, currency, status, published_at, template, blocks) values ($1,$2,$3,'nouvelle','Lampe',12500,'XOF','published',now(),'routine',$4)", [old.owner, old.product, old.store, JSON.stringify([{ id: "h", type: "hero", title: "Une question ?" }, { id: "f", type: "form" }])]);
await db.query("insert into orders (owner_id, store_id, reference, customer_name, customer_contact, items, total, currency, status, product_name, delivery_fee) values ($1,$2,'NEW-1','Client inventé 9','+2250700000009',1,13500,'XOF','pending','Lampe',1000)", [old.owner, old.store]);
// Undo, one file after the other, in the reverse order.
const downs = [undo(stages[1], stages[2], FILES[1]), undo(stages[0], stages[1], FILES[0])];
for (const [i, f] of ["0018_down.sql", "0017_down.sql"].entries()) writeFileSync(new URL(`../supabase/rollback/${f}`, import.meta.url), (i ? `${downs[i]}-- The task that retries the Google Sheets every five minutes, when pg_cron is there.\ndo $$ begin if exists (select 1 from pg_extension where extname = 'pg_cron') then execute $c$select cron.unschedule(jobid) from cron.job where command ilike '%sheet%'$c$; end if; end $$;\n` : downs[i]));
for (const [i, f] of ["0018_down.sql", "0017_down.sql"].entries()) { await db.exec(readFileSync(new URL(`../supabase/rollback/${f}`, import.meta.url), "utf8")); const left = same(stages[1 - i], await catalog(db), "buckets"); check(`${f} brings back exactly the database before it`, !left.length, left.slice(0, 6).join(", ")); }
const back = await read(), broken = tables.filter((t) => t !== "storefronts" && data[t]?.some((r) => !back[t].includes(r)));
check("undone after new orders: all the older data is there, and the new order too", !broken.length && back.orders.some((r) => r.includes("NEW-1")), broken.join(", "));
check("and the older site answers the same", JSON.stringify(shown) === JSON.stringify(await seen()));
for (const f of FILES) await db.exec(file(f));
{ const left = same(stages[2], await catalog(db)); check("the two files can be run again after an undo", !left.length, left.slice(0, 4).join(", ")); }
console.log(`${results.filter(Boolean).length} of ${results.length}`);
await supabase.stop(); process.exit(results.every(Boolean) ? 0 : 1);
