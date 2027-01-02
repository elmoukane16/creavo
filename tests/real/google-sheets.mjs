/**
 * BY HAND ONLY: the real Google, two real test Sheets, and a database that lives in this computer's memory.
 *   GOOGLE_SERVICE_ACCOUNT_FILE=D:/storavid-secrets/google.json node tests/real/google-sheets.mjs <link 1> <link 2>
 * Each run works in new tabs it makes itself ("Test ..."), and never touches the other tabs. The key is read, never shown.
 */
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { spreadsheetId, startColumns } from "../../src/lib/sheets/format.ts";
import { changeColumns, changeSheet, connectSheet, proveSheet, startProof, syncSheet, testSheet } from "../../src/lib/server/sheets.ts";
import { googleEmail } from "../../src/lib/server/google.ts";
import { ANON_KEY, MERCHANT, OWNER, SERVICE_KEY, startLocalSupabase } from "../support/local-supabase.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(Boolean(ok)); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const ids = process.argv.slice(2).map(spreadsheetId);
if (!googleEmail()) { console.log("No key found."); process.exit(1); }
console.log(`Key found for ${googleEmail()}`);

// What the merchant does by hand, done here with the same key, outside STORAVID's own code.
const k = JSON.parse(readFileSync(process.env.GOOGLE_SERVICE_ACCOUNT_FILE, "utf8")), part = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), t = Math.floor(Date.now() / 1000);
const head = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: k.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: t, exp: t + 3600 })}`;
const answer = await fetch("https://oauth2.googleapis.com/token", { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${createSign("RSA-SHA256").update(head).sign(k.private_key, "base64url")}` }) });
check("Google accepts the key", answer.ok, String(answer.status)); if (!answer.ok) process.exit(1);
const { access_token } = await answer.json();
/** Lets Google's count of requests per minute go down: this test asks far more than a shop does. */
const quiet = (seconds) => sleep(seconds * 1000);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(path, body) {
  for (let i = 0; ; i++) {
    const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${path}`, { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${access_token}` }, body: body && JSON.stringify(body) });
    if (r.status === 429 && i < 4) { await sleep(20_000); continue; }
    if (!r.ok) throw new Error(`${r.status} ${(await r.json().catch(() => null))?.error?.message}`);
    return r.json();
  }
}
if (ids.length < 2 || ids.includes(null)) { console.log("The key works. Give the links of two Sheets for the rest."); process.exit(0); }

const FRENCH = [["date", "Date"], ["order_id", "N° commande"], ["customer_name", "Nom"], ["phone", "Téléphone"], ["city", "Ville"], ["address", "Adresse"], ["country", "Pays"], ["product", "Produit"], ["quantity", "Quantité"], ["order_total", "Total"], ["currency", "Devise"], ["status", "Statut"], ["note", "Note"]].map(([key, title]) => ({ key, title }));
const supabase = await startLocalSupabase(), db = supabase.db, config = { url: supabase.url, anonKey: ANON_KEY, serviceKey: SERVICE_KEY };
const sql = async (q, v = []) => (await db.query(q, v)).rows;
await db.exec("create schema net; create table net.calls (n int); create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql security definer as $$ insert into net.calls values (1); select 1::bigint $$; grant usage on schema net to public;");
/** Like online: one request for each call of the database, all at the same time. */
async function deliver() { for (let i = 0; i < 12; i++) { const n = (await sql("delete from net.calls returning n")).length; if (!n) return; await Promise.all(Array.from({ length: n }, () => syncSheet(config))); } }
let n = 0; const mark = Date.now().toString(36).slice(-4).toUpperCase();
const order = async (owner, store, o = {}) => (await sql("insert into orders (owner_id, store_id, reference, customer_name, customer_contact, city, address, product_name, items, total, currency, source) values ($1,$2,$3,$4,$5,'Dakar','Rue 10','Lampe solaire',2,25000,'XOF','checkout') returning id, reference", [owner, store, `T${mark}-${String(++n).padStart(3, "0")}`, o.name ?? `Client ${n}`, o.phone ?? `+221 77 000 0${100 + n}`]))[0];

try {
  const made = [];
  for (const [i, [owner, name]] of [[OWNER.id, "Boutique 1"], [MERCHANT.id, "Boutique 2"]].entries()) {
    const sheet = ids[i], tab = (await api(`${sheet}:batchUpdate`, { requests: [{ addSheet: { properties: { title: `Test ${mark} ${i + 1}` } } }] })).replies[0].addSheet.properties;
    const store = (await sql("insert into stores (owner_id, name, currency) values ($1,$2,'XOF') returning id", [owner, name]))[0].id;
    const { code } = await startProof(config, owner, sheet);
    const early = await proveSheet(config, owner, sheet).then(() => "opened", (e) => e.code); check(`Sheet ${i + 1}: refused before the code is pasted`, early === "code_missing", early);
    await api(`${sheet}/values:batchUpdate`, { valueInputOption: "RAW", data: [{ range: `'${tab.title}'!C4`, values: [[code]] }] });
    await proveSheet(config, owner, sheet); const id = await connectSheet(config, owner, { id: null, storeId: store, sheet, tabId: tab.sheetId, language: "fr", columns: FRENCH });
    made.push({ owner, store, sheet, tab: tab.sheetId, title: tab.title, id });
  }
  const [one, two] = made;
  check("two accounts, two stores, two real Sheets connected", true);
  const read = async (m) => (await api(`${m.sheet}/values/${encodeURIComponent(`'${m.title}'`)}?valueRenderOption=UNFORMATTED_VALUE`)).values ?? [];
  const lineOf = (rows, o) => rows.filter((r) => r[rows[0].indexOf("N° commande")] === o.reference), at = (rows, title) => rows[0].indexOf(title);
  const others = (rows, o) => JSON.stringify(rows.slice(1).filter((r) => r[at(rows, "N° commande")] !== o.reference).sort());
  const change = async (o, status) => { await sql("update orders set status = $2 where id = $1", [o.id, status]); await deliver(); };
  const errors = async () => (await sql("select error from sheet_connections where error <> ''")).map((r) => r.error).join();

  const a = [await order(one.owner, one.store, { phone: "+221 77 123 45 67" }), await order(one.owner, one.store, { phone: "00221770000001" }), await order(one.owner, one.store, { phone: "0770001234", name: "=1+1" }), await order(one.owner, one.store), await order(one.owner, one.store)], b = [await order(two.owner, two.store), await order(two.owner, two.store)];
  await deliver(); let rows = await read(one), other = await read(two);
  check("new orders arrive, each in its own Sheet", a.every((o) => lineOf(rows, o).length === 1) && b.every((o) => lineOf(other, o).length === 1) && rows.length === 6 && other.length === 3, `${rows.length - 1} and ${other.length - 1} ${await errors()}`);
  check("phones keep the + and the zeros, as text", JSON.stringify(a.slice(0, 3).map((o) => lineOf(rows, o)[0]?.[3])) === JSON.stringify(["+221771234567", "+221770000001", "0770001234"]));
  const kinds = (await api(`${one.sheet}?ranges=${encodeURIComponent(`'${one.title}'!A1:M6`)}&fields=sheets.data.rowData.values.effectiveValue`)).sheets[0].data[0].rowData.slice(1).flatMap((r) => r.values.map((v) => Object.keys(v.effectiveValue ?? {})[0]));
  check("no text became a formula or an error", !kinds.includes("errorValue") && lineOf(rows, a[2])[0][2] === "'=1+1", String(lineOf(rows, a[2])[0]?.[2]));
  const bold = (await api(`${one.sheet}?ranges=${encodeURIComponent(`'${one.title}'!A1:M7`)}&fields=sheets.data.rowData.values.effectiveFormat.textFormat.bold`)).sheets[0].data[0].rowData.map((r) => [...new Set(r.values.map((v) => Boolean(v.effectiveFormat?.textFormat?.bold)))].join());
  check("titles in bold, orders not", bold[0] === "true" && bold.slice(1, 6).every((b) => b === "false"), bold.join(" "));
  let before = others(rows, a[1]); await change(a[1], "confirmed"); rows = await read(one);
  check("a change of status: same line, no other line changed", lineOf(rows, a[1]).length === 1 && lineOf(rows, a[1])[0][11] === "Confirmée" && others(rows, a[1]) === before, await errors());

  await api(`${one.sheet}:batchUpdate`, { requests: [{ sortRange: { range: { sheetId: one.tab, startRowIndex: 1 }, sortSpecs: [{ dimensionIndex: 1, sortOrder: "DESCENDING" }] } }] });
  rows = await read(one); before = others(rows, a[0]); await change(a[0], "shipped"); rows = await read(one);
  check("sorted lines: the right line is updated, no other changed", lineOf(rows, a[0])[0]?.[11] === "Expédiée" && others(rows, a[0]) === before && rows[1][1] === a[4].reference, await errors());

  // Sorting again and again while fifteen changes are being sent: what the "same instant" protection is for.
  await api(`${one.sheet}/values:batchUpdate`, { valueInputOption: "RAW", data: [{ range: `'${one.title}'!O2:O6`, values: rows.slice(1).map((r) => [`à moi ${r[1]}`]) }] });
  let sorts = 0, writes = 0; const plain = globalThis.fetch;
  globalThis.fetch = (u, i) => { if (/values:batchUpdate$/.test(String(u))) writes++; return plain(u, i); };
  await quiet(45);
  const wanted = new Map();
  for (let i = 0; i < 15; i++) {
    const o = a[i % 5], s = ["confirmed", "shipped", "delivered"][i % 3]; wanted.set(o.reference, { confirmed: "Confirmée", shipped: "Expédiée", delivered: "Livrée" }[s]);
    // The sort leaves a little later each time, so several land between STORAVID's reading and its writing.
    const merchant = sleep(60 * (i % 8)).then(() => api(`${one.sheet}:batchUpdate`, { requests: [{ sortRange: { range: { sheetId: one.tab, startRowIndex: 1 }, sortSpecs: [{ dimensionIndex: 1, sortOrder: sorts++ % 2 ? "DESCENDING" : "ASCENDING" }] } }] }));
    await change(o, s); await merchant; await sleep(3000);
  }
  globalThis.fetch = plain; rows = await read(one);
  check("15 changes, each while the Sheet is being sorted: every line right, none mixed", rows.length === 6 && a.every((o, i) => { const l = lineOf(rows, o); return l.length === 1 && l[0][11] === wanted.get(o.reference) && l[0][14] === `à moi ${o.reference}` && l[0][2] === (i === 2 ? "'=1+1" : `Client ${i + 1}`); }), `${sorts} sorts, ${writes} writes for 15 changes, so ${Math.max(0, writes - 15)} repairs or second writes ${await errors()}`);
  await quiet(45);

  const where = rows.findIndex((r) => r[1] === a[3].reference); before = others(rows, a[3]);
  await api(`${one.sheet}:batchUpdate`, { requests: [{ deleteDimension: { range: { sheetId: one.tab, dimension: "ROWS", startIndex: where, endIndex: where + 1 } } }] });
  await change(a[3], "processing"); rows = await read(one);
  check("a deleted line comes back once when its order changes, no other changed", lineOf(rows, a[3]).length === 1 && others(rows, a[3]) === before, await errors());

  await api(`${one.sheet}:batchUpdate`, { requests: [{ insertDimension: { range: { sheetId: one.tab, dimension: "COLUMNS", startIndex: 2, endIndex: 3 } } }] });
  await api(`${one.sheet}/values:batchUpdate`, { valueInputOption: "RAW", data: [{ range: `'${one.title}'!C1:C3`, values: [["Livreur"], ["Ibrahima"], ["Mamadou"]] }] });
  rows = await read(one); before = others(rows, a[4]); const mine = lineOf(rows, a[4])[0][2]; await change(a[4], "returned"); const late = await order(one.owner, one.store); await deliver(); rows = await read(one);
  check("a column added by the merchant in the middle is left alone", lineOf(rows, a[4])[0][at(rows, "Statut")] === "Retournée" && (lineOf(rows, a[4])[0][2] ?? "") === (mine ?? "") && lineOf(rows, late)[0]?.[at(rows, "Nom")] === `Client ${n}` && others(rows.filter((r) => r[1] !== late.reference), a[4]) === before, await errors());

  await api(`${one.sheet}:batchUpdate`, { requests: [{ updateSheetProperties: { properties: { sheetId: one.tab, title: `Test ${mark} renommé d'août` }, fields: "title" } }] }); one.title = `Test ${mark} renommé d'août`;
  await change(a[0], "delivered"); rows = await read(one); const kept = (await sql("select tab_name from sheet_connections where id = $1", [one.id]))[0].tab_name;
  check("a renamed tab is followed", lineOf(rows, a[0])[0][at(rows, "Statut")] === "Livrée" && kept === one.title, kept);

  await quiet(20); const many = []; await Promise.all(Array.from({ length: 20 }, async (_, i) => { const m = i % 2 ? two : one; many.push([m, await order(m.owner, m.store)]); })); await deliver(); await deliver();
  rows = await read(one); other = await read(two); const all = [...rows, ...other].map((r) => r[1]).filter((x) => /^T/.test(x));
  check("20 orders at almost the same time: none lost, none twice, each in its own Sheet", many.every(([m, o]) => lineOf(m === one ? rows : other, o).length === 1 && lineOf(m === one ? other : rows, o).length === 0) && new Set(all).size === all.length, `${all.length} lines ${await errors()}`);

  await quiet(50);
  const save = async (m, columns, how, language = "fr") => { await changeColumns(config, m.owner, m.id, columns, how, language); await syncSheet(config, m.id); await deliver(); };
  const value = (rows, o, title) => lineOf2(rows, o)?.[rows[0].indexOf(title)], lineOf2 = (rows, o) => rows.find((r) => r.includes(o.reference)), refs = (rows) => rows.slice(1).map((r) => r[rows[0].indexOf("N° commande")]).filter(Boolean).sort().join();
  const had = refs(rows), ours = [["status", "Statut"], ["order_id", "N° commande"], ["phone", "GSM client"], ["customer_name", "Nom"], ["cash_to_collect", "À encaisser"], ["store", "Boutique"], ["note", "Note"]].map(([key, title]) => ({ key, title }));
  await api(`${one.sheet}/values:batchUpdate`, { valueInputOption: "RAW", data: [{ range: `'${one.title.replace(/'/g, "''")}'!N2`, values: [["ma note"]] }] }); const noted = { reference: rows[1][1] };
  await save(one, ours, "update"); rows = await read(one);
  check("columns rearranged, renamed, added and taken out in the same tab", rows[0].filter((t) => ours.some((c) => c.title === t)).join() === ours.map((c) => c.title).join() && !rows[0].includes("Téléphone") && ["Ville", "Date", "Produit", "Livreur"].every((t) => rows[0].includes(t)) && refs(rows) === had, `${rows[0].join(" | ")} ${await errors()}`);
  check("the merchant's column and note are still on their line", value(rows, noted, "Note") === "ma note" && rows.slice(1).filter((r) => ["Ibrahima", "Mamadou"].includes(r[rows[0].indexOf("Livreur")])).length === 2);
  check("values are under the right titles", value(rows, a[0], "GSM client") === "+221771234567" && value(rows, a[1], "À encaisser") === 25000 && value(rows, a[1], "Boutique") === "Boutique 1" && value(rows, a[0], "Ville") === "Dakar");
  await change(a[1], "delivered"); await sql("update orders set city = 'Thiès', payment = 'paid' where id = $1", [a[1].id]); await deliver(); rows = await read(one);
  check("a change of status after that: right cell, and nothing in a column taken out", value(rows, a[1], "Statut") === "Livrée" && value(rows, a[1], "À encaisser") === 0 && value(rows, a[1], "Ville") === "Dakar");
  await save(one, [...ours, { key: "city", title: "Ville" }], "update"); rows = await read(one);
  check("a column put back is the same one again, with today's values", rows[0].filter((t) => t === "Ville").length === 1 && value(rows, a[1], "Ville") === "Thiès" && refs(rows) === had, await errors());
  await quiet(50);
  // A title the merchant renames: orders wait, nothing is written in a wrong place, and they arrive once the title is back.
  const statusAt = `'${one.title.replace(/'/g, "''")}'!${String.fromCharCode(65 + rows[0].indexOf("Statut"))}1`, title = (t) => api(`${one.sheet}/values:batchUpdate`, { valueInputOption: "RAW", data: [{ range: statusAt, values: [[t]] }] });
  await title("Mon statut"); const during = JSON.stringify(await read(one)); await sql("update orders set status = 'returned' where id = $1", [a[1].id]); const held = await order(one.owner, one.store); await deliver();
  check("a title renamed in the Sheet: explained, orders wait, nothing written", (await errors()) === "headers_changed" && JSON.stringify(await read(one)) === during && (await sql("select count(*)::int as n from sheet_jobs"))[0].n === 2, await errors());
  await title("Statut"); await changeSheet(config, one.owner, one.id, "retry"); await syncSheet(config, one.id); await deliver(); rows = await read(one);
  check("the title put back: what waited arrives, once", value(rows, a[1], "Statut") === "Retournée" && refs(rows).split(",").filter((r) => r === held.reference).length === 1 && !(await errors()), await errors());
  // The language of the statuses belongs to the Sheet.
  await save(one, [...ours, { key: "city", title: "Ville" }], "update", "en"); rows = await read(one); const words = (r) => [...new Set(r.slice(1).filter((x) => x[r[0].indexOf("N° commande")]).map((x) => x[r[0].indexOf("Statut")]))];
  check("language changed to English: every line follows, notes stay", words(rows).every((w) => ["Pending", "Confirmed", "Shipped", "Delivered", "Returned", "Processing"].includes(w)) && value(rows, a[1], "Statut") === "Returned" && value(rows, noted, "Note") === "ma note", words(rows).join());
  await change(a[1], "confirmed"); rows = await read(one); check("the next change is in English too, and the other Sheet stays in French", value(rows, a[1], "Statut") === "Confirmed" && words(await read(two)).join() === "En attente", words(await read(two)).join());
  await quiet(50);
  const old = JSON.stringify(await read(two)); await save(two, startColumns(), "tab", "en"); const fresh = (await sql("select tab_name, tab_id from sheet_connections where id = $1", [two.id]))[0]; const now2 = { ...two, title: fresh.tab_name }; other = await read(now2);
  check("a new tab with the sixteen starting columns and every order; the old tab unchanged", other[0].join() === startColumns().map((c) => c.title).join() && other.length === JSON.parse(old).length && JSON.stringify(await read(two)) === old, `${fresh.tab_name}, ${other.length - 1} lines ${await errors()}`);
  const again = []; await Promise.all(Array.from({ length: 20 }, async (_, i) => { const m = i % 2 ? two : one; again.push([m, await order(m.owner, m.store)]); })); await deliver(); await deliver(); rows = await read(one); other = await read(now2);
  check("20 more orders at once, in two Sheets with different columns: none lost, none twice", again.every(([m, o]) => (m === one ? rows : other).filter((r) => r.includes(o.reference)).length === 1 && (m === one ? other : rows).every((r) => !r.includes(o.reference))) && again.every(([m, o]) => value(m === one ? rows : other, o, m === one ? "Statut" : "Status") === "Pending"), await errors());
  await sql("update sheet_connections set columns = columns"); // as saved
  await testSheet(config, one.owner, { id: one.id, spreadsheetId: one.sheet, tabId: one.tab, columns: (await sql("select columns from sheet_connections where id = $1", [one.id]))[0].columns }); check("the Test button", true);
  await changeSheet(config, one.owner, one.id, "disconnect"); check("disconnecting keeps the lines", (await read(one)).length === rows.length);
  const stolen = (await startProof(config, two.owner, one.sheet), await proveSheet(config, two.owner, one.sheet).then(() => "opened", (e) => e.code)); check("the other account cannot open this Sheet without its own code", stolen === "code_missing", stolen);
} catch (e) { check("the test ran to the end", false, e.code ?? e.message); }
console.log(`\n${results.filter(Boolean).length} of ${results.length} passed`);
await supabase.stop(); process.exit(results.every(Boolean) ? 0 : 1);
