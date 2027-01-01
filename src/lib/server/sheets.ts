/** Server only: connects a merchant's Sheet and writes their orders in it. The database decides which order goes where. */
import { FIELD, HEADERS, orderRow, readTitles, safeText, statusWord, type SheetLanguage, type SheetOrder } from "../sheets/format.ts";
import { translate } from "../i18n/translate.ts";
import { addColumns, addRows, clearCells, openSheet, readAreas, readTab, SheetError, styleHeader, writeCells, type Cell, type Tab, type Write } from "./google.ts";
import type { SupabaseConfig } from "./supabase.ts";

type Answer = { error?: string; [key: string]: unknown };

async function rpc<T = Answer>(config: SupabaseConfig, name: string, args: object): Promise<T> {
  const res = await fetch(`${config.url}/rest/v1/rpc/${name}`, {
    method: "POST", cache: "no-store", body: JSON.stringify(args),
    headers: { apikey: config.serviceKey, Authorization: `Bearer ${config.serviceKey}`, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`Database request failed (${res.status})`);
  return (await res.json()) as T;
}
/** The same, when a refusal from the database is a problem to explain to the merchant. */
async function must(config: SupabaseConfig, name: string, args: object) {
  const answer = await rpc(config, name, args);
  if (answer.error) throw new SheetError(answer.error);
  return answer;
}

const width = HEADERS.fr.length;
/** 1 is A, 26 is Z, 27 is AA. */
const letter = (n: number): string => (n > 26 ? letter(Math.floor((n - 1) / 26)) : "") + String.fromCharCode(65 + ((n - 1) % 26));
/** The whole tab: every line with everything the merchant put in it. */
const all = (tab: Tab) => ({ tab: tab.name, cells: `A1:${letter(tab.columns)}${tab.rows}` });
const titleLine = (tab: Tab) => ({ tab: tab.name, cells: `A1:${letter(tab.columns)}1` });

export const startProof = (config: SupabaseConfig, owner: string, sheet: string) => must(config, "sheet_start", { p_owner: owner, p_sheet: sheet });

/**
 * Looks for the account's own code in the Sheet. Until it is found, nothing about the Sheet is told: not its name, not its tabs,
 * because the address may belong to somebody else.
 */
export async function proveSheet(config: SupabaseConfig, owner: string, sheet: string): Promise<{ title: string; tabs: Tab[] }> {
  const proof = await must(config, "sheet_proof", { p_owner: owner, p_sheet: sheet });
  const open = await openSheet(sheet);
  if (proof.owned) return open;
  const tabs = open.tabs.slice(0, 40);
  const areas = await readAreas(sheet, tabs.map((t) => ({ tab: t.name, cells: `A1:${letter(Math.min(t.columns, 26))}${Math.min(t.rows, 500)}` })));
  const found = areas.flatMap((rows, i) => rows.flatMap((r, y) => r.flatMap((c, x) => (String(c).trim() === proof.code ? [{ tab: tabs[i].name, cell: `${letter(x + 1)}${y + 1}` }] : []))));
  if (!found.length) throw new SheetError("code_missing");
  await clearCells(sheet, found); // also shows that STORAVID is allowed to write
  await must(config, "sheet_claim", { p_owner: owner, p_sheet: sheet });
  return open;
}

/** The tab by its number, which stays the same when the merchant renames it. */
async function findTab(sheet: string, tabId: number) {
  const { title, tabs } = await openSheet(sheet);
  const tab = tabs.find((t) => t.id === tabId);
  if (!tab) throw new SheetError("tab_missing");
  return { title, tab };
}

/** Writes the titles in an empty tab. A tab with anything else in it is refused and left as it is. */
async function prepareTab(sheet: string, tab: Tab, language: SheetLanguage): Promise<SheetLanguage> {
  const [rows] = await readAreas(sheet, [all(tab)]);
  const already = readTitles(rows[0]);
  if (already) { await checkWriting(sheet, tab.name, already); return already.language; }
  if (rows.some((r) => r.some((c) => String(c).trim() !== ""))) throw new SheetError("tab_not_empty");
  if (tab.columns < width) await addColumns(sheet, tab.id, width - tab.columns);
  await writeCells(sheet, tab.name, [{ cells: `A1:${letter(width)}1`, values: [HEADERS[language]] }]);
  await styleHeader(sheet, tab.id, width, [FIELD.number, FIELD.phone]);
  return language;
}
/** Writes the first title over itself: changes nothing, and fails when STORAVID may only read. */
const checkWriting = (sheet: string, tab: string, { language, columns }: { language: SheetLanguage; columns: number[] }) =>
  writeCells(sheet, tab, [{ cells: `${letter(columns[0] + 1)}1`, values: [[HEADERS[language][0]]] }]);

export async function connectSheet(config: SupabaseConfig, owner: string, o: { id: string | null; storeId: string | null; sheet: string; tabId: number; language: SheetLanguage }) {
  // Asked first, so nothing is ever read or written in a Sheet this account did not prove.
  const proof = await must(config, "sheet_proof", { p_owner: owner, p_sheet: o.sheet });
  if (!proof.owned) throw new SheetError("not_proven");
  const save = (language: SheetLanguage, title: string, name: string, onlyCheck = false) => must(config, "sheet_connect", { p_owner: owner, p_id: o.id, p_store: o.storeId, p_sheet: o.sheet, p_title: title, p_tab: o.tabId, p_tab_name: name, p_language: language, p_only_check: onlyCheck });
  await save(o.language, "", "", true);
  const { title, tab } = await findTab(o.sheet, o.tabId);
  const language = await prepareTab(o.sheet, tab, o.language);
  return (await save(language, title, tab.name)).id as string;
}

interface Job { id: number; version: number; action: "write" | "moved" | "deleted"; orderId: string; number: string | null; order?: SheetOrder }
interface Work { id: string; lease: string; spreadsheetId: string; tabId: number; jobs: Job[] }

const same = (a: Cell[] = [], b: Cell[] = []) => { const n = Math.max(a.length, b.length); for (let i = 0; i < n; i++) if (String(a[i] ?? "") !== String(b[i] ?? "")) return false; return true; };

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * Writes every waiting order of one Sheet: known lines are updated in place, the others are added once. One request reads, one
 * updates and one adds, because Google allows STORAVID about sixty of each a minute.
 *
 * Google has no "write only if". So the order number is never written again, and each answer shows which number the written line
 * had at that very moment. If the merchant sorted or deleted lines in the instant between reading and writing, the line of another
 * order is put back exactly as it was, and the work starts again from a fresh reading. `touched` collects the numbers of those
 * lines: their orders are written once more afterwards, so they are right even if Google refused to put them back.
 */
async function writeJobs(work: Work, touched: Set<string>) {
  let todo = work.jobs, tries = 0, name = "";
  do {
    const tab = await readTab(work.spreadsheetId, work.tabId), { rows } = tab;
    name = tab.name;
    const titles = readTitles(rows[0]);
    if (!titles) throw new SheetError("headers_changed");
    const { language, columns } = titles, last = Math.max(...columns) + 1, numberAt = columns[FIELD.number];
    const numberOf = (row: Cell[] | undefined) => String(row?.[numberAt] ?? "").trim();
    const lines = new Map<string, number>();
    rows.forEach((r, i) => { const n = numberOf(r); if (i > 0 && n && !lines.has(n)) lines.set(n, i); });
    /** The thirteen cells at their places; every other column is left alone. */
    const spread = (cells: Write[]) => { const row: Write[] = Array(last).fill(null); columns.forEach((c, i) => { row[c] = cells[i]; }); return row; };
    const line = (i: number) => `A${i + 1}:${letter(last)}${i + 1}`;
    const changes: { job: Job; number: string; at: number; values: Write[] }[] = [], added: Write[][] = [];
    for (const job of todo) {
      const number = safeText(job.number ?? ""), at = lines.get(number);
      if (job.action !== "write" || !job.order) {
        if (at) changes.push({ job, number, at, values: spread(HEADERS.fr.map((_, i) => (i === FIELD.status ? statusWord(job.action, language) : null))) });
        continue;
      }
      const cells: Write[] = orderRow(job.number!, job.order, language, (country) => translate(language, country));
      if (!at) { added.push(spread(cells)); continue; }
      cells[FIELD.number] = null;
      if (cells[FIELD.note] === "") cells[FIELD.note] = null; // the merchant's own words stay when STORAVID has nothing to put there
      changes.push({ job, number, at, values: spread(cells) });
    }
    todo = [];
    if (added.length) await addRows(work.spreadsheetId, tab.name, letter(last), added); // first: inserting at the end moves no line above
    if (changes.length) {
      const written = await writeCells(work.spreadsheetId, tab.name, changes.map((c) => ({ cells: line(c.at), values: [c.values] })));
      const missed = changes.flatMap((c, i) => { const was = numberOf(written[i]?.[0]); return was === c.number ? [] : [{ ...c, was }]; });
      if (missed.length) {
        missed.forEach((m) => { if (m.was) touched.add(m.was); });
        todo = missed.map((m) => m.job);
        for (let i = 0; ; i++) {
          try { await putBack(work, tab.name, rows, missed.map((m) => m.values)); break; } catch (e) { if (i === 3 || !(e instanceof SheetError && /^google_(busy|down)$/.test(e.code))) throw e; await pause(1500 * 2 ** i); }
        }
      }
    }
  } while (todo.length && ++tries < 5);
  if (todo.length) throw new SheetError("sheet_moving");
  return name;
}

/** Finds the lines that were written by mistake and gives each one back what it held a moment before. */
async function putBack(work: Work, tab: string, before: Cell[][], mistakes: Write[][]) {
  for (let i = 0; i < 4; i++) {
    const { rows: now } = await readTab(work.spreadsheetId, work.tabId);
    const left = before.filter((r, n) => n > 0 && r.some((c) => c !== "") && !now.some((x) => same(x, r)));
    const fixes = now.flatMap((row, y) => {
      // A line that holds our text in every cell we wrote, and was, in every other cell, one of the lines that are now missing.
      const wrong = mistakes.find((m) => m.every((v, x) => v === null || String(row[x] ?? "") === String(v)));
      const original = y > 0 && wrong && left.find((r) => !same(r, row) && Array.from({ length: Math.max(r.length, row.length, wrong.length) }, (_, x) => x).every((x) => (wrong[x] ?? null) !== null || String(r[x] ?? "") === String(row[x] ?? "")));
      if (original) return [{ y, original, wrong }];
      // Written below the last line, because lines had just been deleted: an unfinished line without a number. It is emptied.
      return y > 0 && wrong && row.every((c, x) => c === "" || (wrong[x] ?? null) !== null) ? [{ y, original: [] as Cell[], wrong }] : [];
    });
    if (!fixes.length) return;
    // Only the cells we touched are written, and the answer shows again whether the line stayed in place.
    const written = await writeCells(work.spreadsheetId, tab, fixes.map((f) => ({ cells: `A${f.y + 1}:${letter(f.wrong.length)}${f.y + 1}`, values: [f.wrong.map((v, x) => (v === null ? null : f.original[x] ?? ""))] })));
    if (fixes.every((f, n) => same(written[n]?.[0], f.original.slice(0, f.wrong.length)))) return;
  }
}

/** Sends what is waiting for one Sheet. Null when nothing was due, or when another request is already at it. */
export async function syncSheet(config: SupabaseConfig, id: string | null = null): Promise<{ id: string; sent: number; error: string } | null> {
  const work = await rpc<Work | null>(config, "take_sheet_jobs", { p_id: id });
  if (!work) return null;
  const done = work.jobs.map(({ id: job, version, orderId, number }) => ({ id: job, version, orderId, number }));
  const touched = new Set<string>();
  let error = "", name = "";
  try { name = await writeJobs(work, touched); } catch (e) { error = e instanceof SheetError ? e.code : "google_down"; }
  await rpc(config, "finish_sheet_jobs", { p_id: work.id, p_lease: work.lease, p_done: done, p_error: error, p_tab_name: name, p_touched: [...touched] });
  return { id: work.id, sent: error ? 0 : work.jobs.length, error };
}

/** "Test": opens the Sheet and the tab, checks the titles and that writing is allowed. Adds no line. */
export async function testSheet(config: SupabaseConfig, owner: string, c: { id: string; spreadsheetId: string; tabId: number }) {
  let error = "", title = "", name = "";
  try {
    const found = await findTab(c.spreadsheetId, c.tabId);
    title = found.title; name = found.tab.name;
    const [[first]] = await readAreas(c.spreadsheetId, [titleLine(found.tab)]);
    const titles = readTitles(first);
    if (!titles) throw new SheetError("headers_changed");
    await checkWriting(c.spreadsheetId, name, titles);
  } catch (e) { error = e instanceof SheetError ? e.code : "google_down"; }
  await rpc(config, "sheet_tested", { p_owner: owner, p_id: c.id, p_error: error, p_title: title, p_tab_name: name });
  if (error) throw new SheetError(error);
}

/** The connection, only if it belongs to this account. */
export async function ownConnection(config: SupabaseConfig, owner: string, id: string) {
  const res = await fetch(`${config.url}/rest/v1/sheet_connections?select=id,spreadsheet_id,tab_id&id=eq.${encodeURIComponent(id)}&owner_id=eq.${encodeURIComponent(owner)}`, {
    cache: "no-store", headers: { apikey: config.serviceKey, Authorization: `Bearer ${config.serviceKey}` },
  });
  const row = res.ok ? ((await res.json()) as { id: string; spreadsheet_id: string; tab_id: number }[])[0] : undefined;
  if (!row) throw new SheetError("not_found");
  return { id: row.id, spreadsheetId: row.spreadsheet_id, tabId: Number(row.tab_id) };
}

export const changeSheet = (config: SupabaseConfig, owner: string, id: string, action: string) => must(config, "sheet_change", { p_owner: owner, p_id: id, p_action: action });
