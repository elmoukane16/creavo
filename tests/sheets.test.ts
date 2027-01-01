/** Google Sheets: the real database rules and the real sending code, against a stand-in for Google that refuses what Google refuses. */
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { HEADERS, orderRow, phoneText, readTitles, safeText, spreadsheetId } from "../src/lib/sheets/format.ts";
import { SHEET_ERRORS } from "../src/lib/sheets/types.ts";
import { EMAIL, newTab, startGoogle } from "./support/google-stand-in.ts";
import { ANON_KEY, MERCHANT, OWNER, SERVICE_KEY, startLocalSupabase, tokenFor } from "./support/local-supabase.ts";

const google = await startGoogle();
process.env.GOOGLE_STAND_IN = google.url;
process.env.GOOGLE_SERVICE_ACCOUNT_JSON = google.key;
// @ts-expect-error a plain script: it only changes fetch
await import("./support/google-fetch.mjs");
const { changeSheet, connectSheet, ownConnection, proveSheet, startProof, syncSheet, testSheet } = await import("../src/lib/server/sheets.ts");
const { googleEmail } = await import("../src/lib/server/google.ts");

const supabase = await startLocalSupabase();
const db = supabase.db;
const config = { url: supabase.url, anonKey: ANON_KEY, serviceKey: SERVICE_KEY };
const A = OWNER.id, B = MERCHANT.id;
const sid = (n: string) => `sheet-${n}-`.padEnd(44, "x");
const code = (c: string) => (e: unknown) => { assert.equal((e as { code?: string }).code, c); return true; };
const sql = async <T = Record<string, any>,>(q: string, v: unknown[] = []) => (await db.query<T>(q, v)).rows;

/** What pg_net and the five-minute clock do online: carry each call of the database to the site. */
async function deliver() {
  for (let i = 0; i < 30; i++) {
    const calls = await sql<{ url: string; secret: string }>("delete from net.calls returning url, secret");
    if (!calls.length) return;
    for (const c of calls) { assert.match(c.url, /\/api\/sheets\/sync$/); assert.ok(c.secret.length > 60); await syncSheet(config); }
  }
}
let n = 0;
async function order(owner: string, store: string | null, fields: Record<string, unknown> = {}) {
  const o = { owner_id: owner, store_id: store, reference: `SF-${String(++n).padStart(4, "0")}`, customer_name: "Awa Diop", customer_contact: "+221 77 123 45 67", city: "Dakar", address: "Rue 10", product_name: "Lampe", items: 2, total: 25000, currency: "XOF", source: "checkout", ...fields };
  const keys = Object.keys(o);
  const [row] = await sql<{ id: string; reference: string }>(`insert into orders (${keys}) values (${keys.map((_, i) => `$${i + 1}`)}) returning id, reference`, Object.values(o));
  return row;
}
const store = async (owner: string, name: string) => (await sql<{ id: string }>("insert into stores (owner_id, name, currency) values ($1, $2, 'XOF') returning id", [owner, name]))[0].id;
const sheet = (name: string, ...tabs: ReturnType<typeof newTab>[]) => { google.sheets.set(sid(name), { title: `Sheet ${name}`, access: "editor", tabs: tabs.length ? tabs : [newTab(0, "Feuille 1")] }); return sid(name); };
/** The merchant pastes the code, as they would by hand. */
async function prove(owner: string, id: string, tab = 0, row = 5) {
  const c = (await startProof(config, owner, id)).code as string;
  (google.sheets.get(id)!.tabs[tab].cells[row] ??= [])[2] = ` ${c} `;
  return proveSheet(config, owner, id);
}
async function connect(owner: string, storeId: string | null, id: string, tabId = 0, language: "fr" | "en" = "fr") {
  await prove(owner, id);
  return connectSheet(config, owner, { id: null, storeId, sheet: id, tabId, language });
}
const lines = (id: string, tab = 0) => google.sheets.get(id)!.tabs[tab].cells.slice(1).filter((r) => r?.some((c) => c !== "" && c !== undefined));
const numbers = (id: string, tab = 0) => lines(id, tab).map((r) => r[1]);
const state = async (id: string) => (await sql("select state, error, last_synced_at, title, tab_name from sheet_connections where id = $1", [id]))[0];

before(async () => {
  await db.exec(`create schema net; create table net.calls (url text, secret text);
    create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql security definer as $$ insert into net.calls values (url, headers->>'x-hook-secret'); select 1::bigint $$;
    grant usage on schema net to public;`);
});
beforeEach(async () => {
  google.google.mode = "ok"; google.google.justBefore = null; google.sheets.clear();
  await db.exec("delete from sheet_connections; delete from sheet_claims; delete from sheet_proofs; delete from sheet_rows; delete from orders; delete from stores; delete from net.calls;");
});
after(async () => { await supabase.stop(); await google.stop(); });

describe("the line of an order", () => {
  const base = { createdAt: "2027-01-31T23:30:00Z", name: "Awa", phone: "+221 77 123 45 67", city: "N'Djamena", address: "Rue 1", country: "Chad", product: "Lampe", quantity: 2, total: 12500, currency: "XAF", status: "pending", note: "" };
  test("thirteen columns, in the order asked for", () => {
    assert.deepEqual(HEADERS.fr, ["Date", "N° commande", "Nom", "Téléphone", "Ville", "Adresse", "Pays", "Produit", "Quantité", "Total", "Devise", "Statut", "Note"]);
    assert.equal(HEADERS.en.length, 13);
    assert.deepEqual(orderRow("SF-1", base, "fr", () => "Tchad"), ["2027-02-01 00:30", "SF-1", "Awa", "+221 77 123 45 67", "N'Djamena", "Rue 1", "Tchad", "Lampe", 2, 12500, "XAF", "En attente", ""]);
  });
  test("a text that looks like a formula is made harmless", () => {
    for (const bad of ["=HYPERLINK(\"http://x\")", "+1+1", "-2", "@SUM(A1)", "  =A1", "\t=A1", "\u200b=A1", "＝A1"]) assert.match(safeText(bad), /^'/, bad);
    assert.equal(safeText("Awa = Diop"), "Awa = Diop");
    assert.equal(safeText("deux\nlignes"), "deux lignes");
    assert.equal(phoneText("+221 77-123-45"), "+221 77-123-45");
    assert.equal(phoneText("=1+1"), "'=1+1"); assert.equal(phoneText("-77"), "'-77"); assert.equal(phoneText("+cmd|' /C'!A0"), "'+cmd|' /C'!A0");
  });
  test("only real Google Sheets links", () => {
    const id = "1AbC_dEf-123456789012345678901234567890";
    for (const ok of [`https://docs.google.com/spreadsheets/d/${id}/edit#gid=0`, `https://docs.google.com/spreadsheets/u/0/d/${id}/edit?usp=sharing`, ` https://docs.google.com/spreadsheets/d/${id} `]) assert.equal(spreadsheetId(ok), id);
    for (const no of [`http://docs.google.com/spreadsheets/d/${id}`, `https://evil.test/spreadsheets/d/${id}`, `https://docs.google.com.evil.test/spreadsheets/d/${id}`, "https://docs.google.com/document/d/" + id, id, "https://docs.google.com/spreadsheets/d/../x"]) assert.equal(spreadsheetId(no), null, no);
  });
});

describe("connecting", () => {
  test("the address to share with is the one of the key, and the key itself is never handed out", () => assert.equal(googleEmail(), EMAIL));
  test("the code is found in any empty cell, removed, and the titles are written", async () => {
    const shop = await store(A, "Boutique A"), id = sheet("a");
    const open = await prove(A, id);
    assert.deepEqual([open.title, open.tabs.map((t) => t.name)], ["Sheet a", ["Feuille 1"]]);
    await connectSheet(config, A, { id: null, storeId: shop, sheet: id, tabId: 0, language: "fr" });
    const tab = google.sheets.get(id)!.tabs[0];
    assert.deepEqual(tab.cells[0], HEADERS.fr);
    assert.deepEqual(lines(id), [], "the code is gone");
    assert.deepEqual(tab.text, [1, 3], "order number and phone are text columns");
  });
  test("without the code nothing is told about the Sheet, and it cannot be connected", async () => {
    const shop = await store(B, "Boutique B"), id = sheet("a");
    const { code: mine } = await startProof(config, A, id), { code: theirs } = await startProof(config, B, id);
    assert.notEqual(mine, theirs);
    google.sheets.get(id)!.tabs[0].cells[3] = [mine as string];
    await assert.rejects(proveSheet(config, B, id), code("code_missing"));
    await assert.rejects(connectSheet(config, B, { id: null, storeId: shop, sheet: id, tabId: 0, language: "fr" }), code("not_proven"));
    assert.equal(google.sheets.get(id)!.tabs[0].cells[3][0], mine, "nothing was written");
  });
  test("a Sheet belongs to one account, even if its owner lets the other paste a code", async () => {
    const a = await store(A, "A"), b = await store(B, "B"), id = sheet("a", newTab(0, "Un"), newTab(7, "Deux"));
    const connection = await connect(A, a, id);
    await assert.rejects(prove(B, id), code("sheet_taken"));
    await assert.rejects(connectSheet(config, B, { id: null, storeId: b, sheet: id, tabId: 7, language: "fr" }), code("not_proven"));
    await changeSheet(config, A, connection, "disconnect");
    assert.equal((await prove(B, id)).title, "Sheet a", "free again once disconnected");
  });
  test("not shared, read only, wrong tab, other data: each is said, and nothing is overwritten", async () => {
    const shop = await store(A, "A"), id = sheet("a", newTab(0, "Ventes 2026", [["Client", "Montant"], ["Ali", 500]]), newTab(4, "Vide"));
    google.sheets.get(id)!.access = "none"; await assert.rejects(prove(A, id), code("no_access"));
    google.sheets.get(id)!.access = "reader"; await assert.rejects(prove(A, id), code("not_editor"));
    google.sheets.get(id)!.access = "editor"; await prove(A, id);
    const link = { id: null, storeId: shop, sheet: id, language: "fr" as const };
    await assert.rejects(connectSheet(config, A, { ...link, tabId: 0 }), code("tab_not_empty"));
    await assert.rejects(connectSheet(config, A, { ...link, tabId: 99 }), code("tab_missing"));
    assert.deepEqual(google.sheets.get(id)!.tabs[0].cells.slice(0, 2), [["Client", "Montant"], ["Ali", 500]]);
    await connectSheet(config, A, { ...link, tabId: 4 });
  });
  test("a tab with only a few columns gets the missing ones", async () => {
    const shop = await store(A, "A"), id = sheet("a", { ...newTab(0, "Petit"), columns: 4 });
    await connect(A, shop, id);
    assert.equal(google.sheets.get(id)!.tabs[0].columns, 13);
  });
  test("one Sheet per store, and one store per tab", async () => {
    const one = await store(A, "1"), two = await store(A, "2"), id = sheet("a", newTab(0, "Un"), newTab(1, "Deux"));
    await connect(A, one, id);
    await assert.rejects(connectSheet(config, A, { id: null, storeId: one, sheet: id, tabId: 1, language: "fr" }), code("store_taken"));
    await assert.rejects(connectSheet(config, A, { id: null, storeId: two, sheet: id, tabId: 0, language: "fr" }), code("tab_taken"));
    await connectSheet(config, A, { id: null, storeId: two, sheet: id, tabId: 1, language: "en" });
    assert.equal(readTitles(google.sheets.get(id)!.tabs[1].cells[0])?.language, "en");
  });
  test("another merchant's store or connection cannot be used", async () => {
    const a = await store(A, "A"), b = await store(B, "B"), ida = sheet("a"), idb = sheet("b");
    const ca = await connect(A, a, ida);
    await prove(B, idb);
    await assert.rejects(connectSheet(config, B, { id: null, storeId: a, sheet: idb, tabId: 0, language: "fr" }), code("store_unknown"));
    await assert.rejects(connectSheet(config, B, { id: ca, storeId: b, sheet: idb, tabId: 0, language: "fr" }), code("not_found"));
    await assert.rejects(ownConnection(config, B, ca), code("not_found"));
    for (const action of ["pause", "resume", "retry", "backfill", "disconnect"]) await assert.rejects(changeSheet(config, B, ca, action), code("not_found"));
    assert.equal((await state(ca)).state, "connected");
  });
});

describe("sending orders", () => {
  test("two accounts, two stores each, several Sheets: every order is in its own Sheet and nowhere else", async () => {
    const a1 = await store(A, "A1"), a2 = await store(A, "A2"), b1 = await store(B, "B1"), b2 = await store(B, "B2");
    const where: [string, string | null, string][] = [[A, a1, sheet("a1")], [A, a2, sheet("a2")], [A, null, sheet("a0")], [B, b1, sheet("b1")], [B, null, sheet("b0")]];
    for (const [owner, s, id] of where) await connect(owner, s, id);
    const expected = new Map<string, string[]>(where.map(([, , id]) => [id, []]));
    for (let i = 0; i < 40; i++) {
      const places: [string, string | null][] = [...where.map(([o, s]) => [o, s] as [string, string | null]), [B, b2]]; // B2 has no Sheet
      const [owner, s] = places[(i * 7) % places.length];
      const o = await order(owner, s, { customer_name: `${owner === A ? "A" : "B"}-${i}` });
      const target = where.find((w) => w[0] === owner && w[1] === s);
      if (target) expected.get(target[2])!.push(o.reference);
      if (i % 5 === 0) await deliver();
    }
    await deliver();
    for (const [owner, , id] of where) {
      assert.ok(expected.get(id)!.length > 3);
      assert.deepEqual([...numbers(id)].sort(), expected.get(id)!.sort());
      assert.ok(lines(id).every((l) => String(l[2]).startsWith(owner === A ? "A-" : "B-")));
    }
    assert.equal((await sql("select count(*)::int as n from sheet_jobs"))[0].n, 0);
  });
  test("a change of status updates the same line, also after the merchant sorted the Sheet and wrote in it", async () => {
    const shop = await store(A, "A"), id = sheet("a"), c = await connect(A, shop, id);
    const first = await order(A, shop), second = await order(A, shop); await deliver();
    const cells = google.sheets.get(id)!.tabs[0].cells;
    [cells[1], cells[2]] = [cells[2], cells[1]]; cells[2][12] = "rappeler lundi"; cells[2][13] = "ma colonne";
    await sql("update orders set status = 'confirmed' where id = $1", [first.id]); await sql("update orders set status = 'delivered', payment = 'paid' where id = $1", [first.id]);
    await deliver();
    assert.deepEqual(numbers(id), [second.reference, first.reference]);
    assert.deepEqual([cells[2][11], cells[2][12], cells[2][13], cells[1][11]], ["Livrée", "rappeler lundi", "ma colonne", "En attente"]);
    assert.ok((await state(c)).last_synced_at);
  });
  test("opening an order or paying attention to it sends nothing", async () => {
    const shop = await store(A, "A"), o = (await connect(A, shop, sheet("a")), await order(A, shop)); await deliver();
    await sql("update orders set seen_at = now(), pushed_at = now() where id = $1", [o.id]);
    assert.equal((await sql("select count(*)::int as n from sheet_jobs"))[0].n, 0);
  });
  test("buyers' texts arrive as text: no formula, no lost zero", async () => {
    const shop = await store(A, "A"), id = sheet("a"); await connect(A, shop, id);
    await order(A, shop, { customer_name: "=IMPORTXML(\"http://evil\")", customer_contact: "0077123456", city: "@SUM(A1)", address: "+1", note: "-5", product_name: "=1+1" }); await deliver();
    const [line] = lines(id);
    assert.deepEqual(line.slice(2, 8), ["'=IMPORTXML(\"http://evil\")", "0077123456", "'@SUM(A1)", "'+1", "", "'=1+1"]);
    assert.equal(line[12], "'-5"); assert.equal(typeof line[9], "number");
  });
  test("Google is down: the order is saved at once, the problem is shown, then everything arrives once", async () => {
    const shop = await store(A, "A"), id = sheet("a"), c = await connect(A, shop, id);
    google.google.mode = "down";
    const o = await order(A, shop); assert.ok(o.id); await deliver();
    assert.deepEqual([(await state(c)).state, (await state(c)).error], ["error", "google_down"]);
    const [job] = await sql("select tries, next_at > now() as later from sheet_jobs"); assert.deepEqual(job, { tries: 1, later: true });
    google.google.mode = "ok";
    await deliver(); assert.deepEqual(numbers(id), [], "not before its time");
    await sql("update sheet_jobs set next_at = now()"); await db.exec("select retry_sheet_jobs()"); await deliver();
    assert.deepEqual(numbers(id), [o.reference]); assert.equal((await state(c)).state, "connected");
  });
  test("the line was added but Google's answer was lost: the next try adds no second line", async () => {
    const shop = await store(A, "A"), id = sheet("a"), c = await connect(A, shop, id);
    google.google.mode = "lost"; const o = await order(A, shop); await deliver();
    assert.equal((await state(c)).state, "error");
    google.google.mode = "ok"; await changeSheet(config, A, c, "retry"); await syncSheet(config, c);
    assert.deepEqual(numbers(id), [o.reference]);
  });
  test("several requests at the same time still add one line per order", async () => {
    const shop = await store(A, "A"), id = sheet("a"); await connect(A, shop, id);
    google.google.slow = 15;
    for (let i = 0; i < 12; i++) await order(A, shop);
    await Promise.all(Array.from({ length: 8 }, () => syncSheet(config))); google.google.slow = 0; await deliver();
    assert.equal(numbers(id).length, 12); assert.equal(new Set(numbers(id)).size, 12);
  });
  test("an order changed while it is being sent is sent again", async () => {
    const shop = await store(A, "A"), id = sheet("a"); await connect(A, shop, id);
    google.google.slow = 40; const o = await order(A, shop);
    const sending = syncSheet(config); await new Promise((r) => setTimeout(r, 120));
    await sql("update orders set status = 'shipped' where id = $1", [o.id]); await sending; google.google.slow = 0; await deliver();
    assert.deepEqual(lines(id).map((l) => l[11]), ["Expédiée"]);
  });
  test("after seven automatic tries it waits for the merchant, and \"Resend failures\" sends it", async () => {
    const shop = await store(A, "A"), id = sheet("a"), c = await connect(A, shop, id);
    google.sheets.get(id)!.access = "none"; await order(A, shop);
    for (let i = 0; i < 9; i++) { await sql("update sheet_jobs set next_at = now() where next_at is not null"); await syncSheet(config); }
    assert.deepEqual((await sql("select tries, next_at from sheet_jobs"))[0], { tries: 8, next_at: null });
    assert.equal((await state(c)).error, "no_access");
    google.sheets.get(id)!.access = "editor"; await changeSheet(config, A, c, "retry"); await syncSheet(config, c);
    assert.equal(numbers(id).length, 1);
  });
  test("pause keeps the orders and resume sends them", async () => {
    const shop = await store(A, "A"), id = sheet("a"), c = await connect(A, shop, id);
    await changeSheet(config, A, c, "pause"); await order(A, shop); await deliver();
    assert.equal(numbers(id).length, 0); assert.equal((await state(c)).state, "paused");
    await changeSheet(config, A, c, "resume"); await syncSheet(config, c); assert.equal(numbers(id).length, 1);
  });
  test("old orders are added only when asked, without doubles, and disconnecting keeps the Sheet", async () => {
    const shop = await store(A, "A"), other = await store(A, "Autre"), id = sheet("a");
    for (let i = 0; i < 3; i++) await order(A, shop); await order(A, other); await order(B, null);
    const c = await connect(A, shop, id); await deliver(); assert.equal(numbers(id).length, 0);
    assert.equal((await changeSheet(config, A, c, "backfill")).count, 3); await syncSheet(config, c); assert.equal(numbers(id).length, 3);
    await changeSheet(config, A, c, "disconnect"); assert.equal(numbers(id).length, 3, "the lines stay");
    await order(A, shop); await deliver(); assert.equal(numbers(id).length, 3);
    const again = await connect(A, shop, id); await changeSheet(config, A, again, "backfill"); await syncSheet(config, again);
    assert.equal(numbers(id).length, 4); assert.equal(new Set(numbers(id)).size, 4);
  });
  test("orders without a number, or with the same one typed twice, each keep their own line", async () => {
    const shop = await store(A, "A"), id = sheet("a"); await connect(A, shop, id);
    const typed = [await order(A, shop, { reference: "12", source: "manual" }), await order(A, shop, { reference: "12", source: "manual" }), await order(A, shop, { reference: "", source: "manual" })]; await deliver();
    assert.equal(new Set(numbers(id)).size, 3);
    for (const o of typed) await sql("update orders set status = 'shipped' where id = $1", [o.id]); await deliver();
    assert.equal(lines(id).length, 3); assert.ok(lines(id).every((l) => l[11] === "Expédiée"));
    await sql("update orders set reference = '99' where id = $1", [typed[0].id]); await deliver();
    assert.equal(lines(id).length, 3); assert.ok(!numbers(id).includes("99"), "a line keeps its first number, which is how it is found");
  });
  test("moved to another store, or deleted: the old line says so, and a deleted store sends its orders nowhere else", async () => {
    const one = await store(A, "1"), two = await store(A, "2"), s1 = sheet("a"), s2 = sheet("b"), s0 = sheet("c");
    await connect(A, one, s1); await connect(A, two, s2); await connect(A, null, s0);
    const o = await order(A, one), gone = await order(A, one); await deliver();
    await sql("update orders set store_id = $1 where id = $2", [two, o.id]); await sql("delete from orders where id = $1", [gone.id]); await deliver();
    assert.deepEqual(lines(s1).map((l) => l[11]), ["Autre boutique", "Supprimée"]); assert.deepEqual(numbers(s2), [o.reference]);
    await sql("delete from stores where id = $1", [two]); await deliver(); assert.deepEqual(numbers(s0), []); assert.deepEqual(numbers(s2), [o.reference]);
  });
  /** Six orders with the merchant's own words beside them, and what every line holds except the order being changed. */
  async function six() {
    const shop = await store(A, "A"), id = sheet("a"), c = await connect(A, shop, id);
    const made = []; for (let i = 0; i < 6; i++) made.push(await order(A, shop, { customer_name: `Client ${i}`, customer_contact: `+221 77 000 00 0${i}` })); await deliver();
    const tab = google.sheets.get(id)!.tabs[0]; tab.cells.length = 7; tab.cells.slice(1).forEach((r, i) => { r[12] = `note ${i}`; r[14] = `mien ${i}`; });
    const others = (number: string) => JSON.stringify(tab.cells.slice(1).filter((r) => r?.[1] && r[1] !== number).map((r) => [...r]).sort((x, y) => String(x[1]).localeCompare(String(y[1]))));
    return { shop, id, c, made, tab, others };
  }
  test("the merchant sorts in the very instant between reading and writing: no other line changes", async () => {
    for (const turn of [1, 2, 3, 4, 5]) {
      const { id, made, tab, others } = await six(), mine = made[0], before = others(mine.reference);
      await sql("update orders set status = 'shipped' where id = $1", [mine.id]);
      google.google.justBefore = (s) => { const [h, ...r] = s.tabs[0].cells; s.tabs[0].cells = [h, ...r.slice(turn), ...r.slice(0, turn)]; }; await deliver();
      assert.equal(others(mine.reference), before, `turned by ${turn}`); const line = tab.cells.find((r) => r[1] === mine.reference)!;
      assert.deepEqual([line[2], line[11], line[12], line[14]], ["Client 0", "Expédiée", "note 0", "mien 0"]); assert.equal(numbers(id).length, 6);
      await db.exec("delete from sheet_connections; delete from orders; delete from stores");
    }
  });
  test("sorted in that instant, and then Google refuses: the other line is right again as soon as Google answers", async () => {
    for (const trouble of ["busy", "none"] as const) {
      const { id, c, made, tab, others } = await six(), mine = made[0], before = others(mine.reference);
      await sql("update orders set status = 'shipped' where id = $1", [mine.id]);
      google.google.justBefore = (s) => { const [h, ...r] = s.tabs[0].cells; s.tabs[0].cells = [h, ...r.slice(2), ...r.slice(0, 2)]; if (trouble === "busy") setTimeout(() => { google.google.mode = "busy"; setTimeout(() => { google.google.mode = "ok"; }, 900); }, 3); else setTimeout(() => { s.access = "none"; }, 8); };
      await deliver(); google.sheets.get(id)!.access = "editor"; await changeSheet(config, A, c, "retry"); await syncSheet(config, c); await deliver();
      assert.equal(others(mine.reference), before, trouble); assert.equal(tab.cells.find((r) => r[1] === mine.reference)![11], "Expédiée"); assert.equal(numbers(id).length, 6);
      await db.exec("delete from sheet_connections; delete from orders; delete from stores");
    }
  });
  test("the merchant deletes lines in that same instant: no other line changes, and no half line stays", async () => {
    const { id, made, others } = await six(), mine = made[5], gone = made[1], tab = google.sheets.get(id)!.tabs[0];
    const before = JSON.parse(others(mine.reference)).filter((r: unknown[]) => r[1] !== gone.reference);
    await sql("update orders set status = 'shipped' where id = $1", [mine.id]);
    google.google.justBefore = (s) => { s.tabs[0].cells.splice(2, 1); }; await deliver();
    assert.deepEqual(JSON.parse(others(mine.reference)), before); assert.deepEqual(lines(id).length, 5); assert.ok(lines(id).every((l) => l[1]));
    assert.equal(tab.cells.find((r) => r[1] === mine.reference)![11], "Expédiée");
  });
  test("a line deleted by the merchant comes back once if the order changes, and touches no other", async () => {
    const { id, made, others } = await six(), mine = made[2], tab = google.sheets.get(id)!.tabs[0], before = others(mine.reference);
    tab.cells.splice(3, 1); await sql("update orders set status = 'delivered' where id = $1", [mine.id]); await deliver();
    assert.equal(others(mine.reference), before); assert.equal(numbers(id).filter((x) => x === mine.reference).length, 1);
  });
  test("columns added or moved by the merchant are followed, and their cells are never written", async () => {
    const { id, shop, made, tab } = await six();
    for (const r of tab.cells) { r.splice(2, 0, r === tab.cells[0] ? "Livreur" : "Ibrahima"); const [d] = r.splice(0, 1); r.push(d); }
    await sql("update orders set status = 'confirmed' where id = $1", [made[3].id]); const fresh = await order(A, shop); await deliver();
    const at = (t: string) => tab.cells[0].indexOf(t), line = tab.cells.find((r) => r[at("N° commande")] === made[3].reference)!, added = tab.cells.find((r) => r[at("N° commande")] === fresh.reference)!;
    assert.deepEqual([line[at("Livreur")], line[at("Statut")], line[at("Nom")]], ["Ibrahima", "Confirmée", "Client 3"]);
    assert.deepEqual([added[at("Livreur")], added[at("Téléphone")], added[at("Statut")]], ["", "+221 77 123 45 67", "En attente"]); assert.match(String(added[at("Date")]), /^\d{4}-/);
    assert.equal(lines(id).length, 7);
  });
  test("changed titles stop the sending instead of filling the wrong columns; a renamed tab is followed", async () => {
    const shop = await store(A, "A"), id = sheet("a"), c = await connect(A, shop, id), tab = google.sheets.get(id)!.tabs[0];
    tab.title = "Commandes d'août"; await order(A, shop); await deliver();
    assert.equal(numbers(id).length, 1); assert.equal((await state(c)).tab_name, "Commandes d'août");
    tab.cells[0][3] = "GSM"; await order(A, shop); await deliver();
    assert.equal(numbers(id).length, 1); assert.equal((await state(c)).error, "headers_changed");
    await assert.rejects(testSheet(config, A, { id: c, spreadsheetId: id, tabId: 0 }), code("headers_changed"));
    tab.cells[0][3] = "Téléphone"; await testSheet(config, A, { id: c, spreadsheetId: id, tabId: 0 }); assert.equal((await state(c)).state, "connected");
  });
});

describe("the database itself", () => {
  test("an order is saved even when the Sheets tables fail or pg_net is missing", async () => {
    const shop = await store(A, "A"); await connect(A, shop, sheet("a"));
    await db.exec("alter table net.calls rename to gone"); assert.ok((await order(A, shop)).id); await db.exec("alter table net.gone rename to calls");
    await db.exec("alter table sheet_jobs rename to gone_jobs"); const o = await order(A, shop); await sql("update orders set status = 'shipped' where id = $1", [o.id]); await db.exec("alter table gone_jobs rename to sheet_jobs");
    assert.equal((await sql("select count(*)::int as n from orders"))[0].n, 2);
  });
  test("a merchant reads only their own connections, changes none directly, and reaches no server function", async () => {
    const a = await connect(A, await store(A, "A"), sheet("a")); await order(A, (await sql("select store_id from sheet_connections where id = $1", [a]))[0].store_id);
    const ask = (who: string | null, method: string, path: string, body?: object) => fetch(`${supabase.url}/rest/v1/${path}`, { method, body: body && JSON.stringify(body), headers: { apikey: ANON_KEY, "content-type": "application/json", prefer: "return=representation", ...(who ? { authorization: `Bearer ${tokenFor(who)}` } : {}) } }).then(async (r) => ({ ok: r.ok, rows: await r.json().catch(() => null) }));
    const columns = "id,store_id,spreadsheet_id,title,tab_id,tab_name,language,state,error,last_synced_at,created_at";
    assert.equal((await ask(A, "GET", `sheet_connections?select=${columns}`)).rows.length, 1);
    assert.deepEqual((await ask(B, "GET", `sheet_connections?select=${columns}`)).rows, []); assert.deepEqual((await ask(B, "GET", "sheet_jobs?select=id,connection_id,tries,next_at,error")).rows, []);
    assert.equal((await ask(null, "GET", `sheet_connections?select=${columns}`)).ok, false);
    for (const t of ["sheet_claims", "sheet_proofs", "sheet_rows"]) for (const who of [A, B, null]) assert.equal((await ask(who, "GET", `${t}?select=owner_id`)).ok, false, t);
    for (const who of [A, B]) {
      assert.equal((await ask(who, "PATCH", `sheet_connections?id=eq.${a}`, { state: "paused" })).ok, false); assert.equal((await ask(who, "DELETE", `sheet_connections?id=eq.${a}`)).ok, false);
      for (const [f, args] of [["sheet_claim", { p_owner: who, p_sheet: sid("z") }], ["sheet_change", { p_owner: A, p_id: a, p_action: "disconnect" }], ["take_sheet_jobs", {}], ["sheet_start", { p_owner: A, p_sheet: sid("a") }], ["retry_sheet_jobs", {}], ["kick_sheet_sync", {}]] as const) assert.equal((await ask(who, "POST", `rpc/${f}`, args)).ok, false, f);
    }
    assert.equal((await state(a)).state, "connected");
  });
  test("the update can be run twice and every new table has RLS", async () => {
    const { readFileSync } = await import("node:fs"); await db.exec(readFileSync("supabase/migrations/0017_google_sheets.sql", "utf8"));
    assert.deepEqual(await sql("select tablename from pg_tables where schemaname = 'public' and not rowsecurity"), []);
  });
  test("every problem has an explanation", async () => {
    const { readFileSync } = await import("node:fs");
    const used = ["src/lib/server/sheets.ts", "src/lib/server/google.ts"].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/"([a-z]+_[a-z_]+)"\)/g)].map((m) => m[1])).filter((c) => !/^(sheet_|take_|finish_)/.test(c) || c === "sheet_taken");
    const inDatabase = [...readFileSync("supabase/migrations/0017_google_sheets.sql", "utf8").matchAll(/\{"error": "([a-z_]+)"\}/g)].map((m) => m[1]);
    assert.ok(used.length > 8); assert.deepEqual([...used, ...inDatabase].filter((c) => !Object.hasOwn(SHEET_ERRORS, c)), []);
  });
});
