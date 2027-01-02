/**
 * BY HAND ONLY, with a person: STORAVID's access to a real test Sheet is taken away, then given back.
 *   GOOGLE_SERVICE_ACCOUNT_FILE=... node tests/real/google-access.mjs <link>      It waits for each of the two actions.
 */
import { spreadsheetId, startColumns } from "../../src/lib/sheets/format.ts";
import { SHEET_ERRORS } from "../../src/lib/sheets/types.ts";
import { connectSheet, proveSheet, startProof, syncSheet } from "../../src/lib/server/sheets.ts";
import { addSheetForTest, readTab, writeCells } from "./by-hand.mjs";
import { ANON_KEY, OWNER, SERVICE_KEY, startLocalSupabase } from "../support/local-supabase.ts";

const sheet = spreadsheetId(process.argv[2]), supabase = await startLocalSupabase(), db = supabase.db, config = { url: supabase.url, anonKey: ANON_KEY, serviceKey: SERVICE_KEY };
const sql = async (q, v = []) => (await db.query(q, v)).rows, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), say = (t) => console.log(`${new Date().toTimeString().slice(0, 8)}  ${t}`);
let bad = 0; const check = (name, ok, detail = "") => { if (!ok) bad++; say(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const store = (await sql("insert into stores (owner_id, name, currency) values ($1,'Boutique accès','XOF') returning id", [OWNER.id]))[0].id;
const order = async (ref) => (await sql("insert into orders (owner_id, store_id, reference, customer_name, customer_contact, product_name, items, total, currency, source) values ($1,$2,$3,'Awa Diop','+221 77 123 45 67','Lampe',1,12500,'XOF','checkout') returning id", [OWNER.id, store, ref]))[0].id;
const state = async () => (await sql("select state, error from sheet_connections"))[0], waiting = async () => (await sql("select count(*)::int as n from sheet_jobs"))[0].n;
const due = () => sql("update sheet_jobs set next_at = now(), tries = 0");

const tab = await addSheetForTest(sheet, `Test accès ${Date.now().toString(36).slice(-4).toUpperCase()}`);
const { code } = await startProof(config, OWNER.id, sheet); await writeCells(sheet, tab.title, [{ cells: "C4", values: [[code]] }]);
await proveSheet(config, OWNER.id, sheet); const id = await connectSheet(config, OWNER.id, { id: null, storeId: store, sheet, tabId: tab.sheetId, language: "fr", columns: startColumns() });
const first = await order("ACCES-1"); await syncSheet(config, id); check("connected, first order in the tab", (await readTab(sheet, tab.sheetId)).rows.length === 2, tab.title);

say("WAITING: take STORAVID's access away");
const until = Date.now() + 20 * 3_600_000; let refused = false;
while (!refused && Date.now() < until) { await sleep(10_000); await sql("update orders set note = note || '' where id = $1", [first]); refused = await readTab(sheet, tab.sheetId).then(() => false, (e) => e.code === "no_access"); }
if (!refused) { say("nobody took the access away"); process.exit(1); }
say("access is gone");
for (const r of ["ACCES-2", "ACCES-3"]) await order(r); await sql("update orders set status = 'confirmed' where id = $1", [first]); await syncSheet(config, id);
const s = await state(); check("orders are still saved, and the page explains the problem", s.state === "error" && (await sql("select count(*)::int as n from orders"))[0].n === 3 && (await waiting()) === 3, SHEET_ERRORS[s.error]);

say("WAITING: give the access back, as Editor");
while (refused && Date.now() < until) { await sleep(10_000); refused = await readTab(sheet, tab.sheetId).then(() => false, () => true); }
if (refused) { say("nobody gave the access back"); process.exit(1); }
for (let i = 0; i < 6 && (await waiting()); i++) { await due(); await syncSheet(config, id); if (await waiting()) await sleep(10_000); }
const rows = (await readTab(sheet, tab.sheetId)).rows.slice(1);
check("access back: everything that waited arrives, once, and the changed order is on its own line", rows.map((r) => r[0]).join() === "ACCES-1,ACCES-2,ACCES-3" && rows[0][13] === "Confirmée" && rows[1][13] === "En attente" && (await state()).state === "connected", `${rows.map((r) => `${r[0]} ${r[13]}`).join(", ")} ${(await state()).error}`);
say(bad ? "FAILED" : "DONE"); await supabase.stop(); process.exit(bad ? 1 : 0);
