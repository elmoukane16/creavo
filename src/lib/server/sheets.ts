/** Server only: connects a merchant's Sheet and writes their orders in it. The database decides which order goes where. */
import { COLUMN, HEADERS, headerLanguage, orderRow, safeText, statusWord, type SheetLanguage, type SheetOrder } from "../sheets/format.ts";
import { translate } from "../i18n/translate.ts";
import { addColumns, addRows, clearCells, openSheet, readAreas, SheetError, styleHeader, writeCells, type Cell, type Tab } from "./google.ts";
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
const head = (tab: Tab) => ({ tab: tab.name, cells: `A1:${letter(Math.min(tab.columns, width))}1` });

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
async function prepareTab(sheet: string, { id, name: tab, rows: height, columns }: Tab, language: SheetLanguage): Promise<SheetLanguage> {
  const [rows] = await readAreas(sheet, [{ tab, cells: `A1:${letter(columns)}${height}` }]);
  const already = headerLanguage(rows[0]);
  if (already) { await writeCells(sheet, tab, [{ cells: "A1", values: [[HEADERS[already][0]]] }]); return already; } // shows it may write
  if (rows.some((r) => r.some((c) => String(c).trim() !== ""))) throw new SheetError("tab_not_empty");
  if (columns < width) await addColumns(sheet, id, width - columns);
  await writeCells(sheet, tab, [{ cells: `A1:${COLUMN.last}1`, values: [HEADERS[language]] }]);
  await styleHeader(sheet, id, width, [1, COLUMN.phone]);
  return language;
}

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

interface Job { id: number; version: number; action: "write" | "moved" | "deleted"; orderId: string; find: string | null; number: string | null; order?: SheetOrder }
interface Work { id: string; lease: string; spreadsheetId: string; tabId: number; jobs: Job[] }

/** Writes every waiting order of one Sheet: known lines are updated in place, the others are added once. */
async function writeJobs(work: Work) {
  const { title, tab } = await findTab(work.spreadsheetId, work.tabId);
  if (tab.columns < width) throw new SheetError("headers_changed");
  const [titles, numbers] = await readAreas(work.spreadsheetId, [head(tab), { tab: tab.name, cells: `${COLUMN.number}1:${COLUMN.number}${tab.rows}` }]);
  const language = headerLanguage(titles[0]);
  if (!language) throw new SheetError("headers_changed");
  // Read again at every turn, so lines the merchant sorted or moved are still found.
  const lines = new Map<string, number>();
  numbers.forEach((r, i) => { const n = String(r[0] ?? "").trim(); if (i > 0 && n && !lines.has(n)) lines.set(n, i + 1); });
  const changes: { cells: string; values: Cell[][] }[] = [], added: Cell[][] = [];
  for (const j of work.jobs) {
    const line = [j.find, j.number].map((n) => (n ? lines.get(safeText(n)) : undefined)).find(Boolean);
    if (j.action !== "write" || !j.order || !j.number) {
      if (line) changes.push({ cells: `${COLUMN.status}${line}`, values: [[statusWord(j.action, language)]] });
      continue;
    }
    const row = orderRow(j.number, j.order, language, (name) => translate(language, name));
    if (!line) { added.push(row); continue; }
    // The merchant's own words in "Note" stay when STORAVID has nothing to put there.
    changes.push(row[width - 1] === "" ? { cells: `A${line}:${COLUMN.beforeNote}${line}`, values: [row.slice(0, -1)] } : { cells: `A${line}:${COLUMN.last}${line}`, values: [row] });
  }
  if (changes.length) await writeCells(work.spreadsheetId, tab.name, changes);
  if (added.length) await addRows(work.spreadsheetId, tab.name, COLUMN.last, added);
  return { title, name: tab.name };
}

/** Sends what is waiting for one Sheet. Null when nothing was due, or when another request is already at it. */
export async function syncSheet(config: SupabaseConfig, id: string | null = null): Promise<{ id: string; sent: number; error: string } | null> {
  const work = await rpc<Work | null>(config, "take_sheet_jobs", { p_id: id });
  if (!work) return null;
  const done = work.jobs.map(({ id: job, version, orderId, number }) => ({ id: job, version, orderId, number }));
  let error = "", title = "", name = "";
  try { ({ title, name } = await writeJobs(work)); } catch (e) { error = e instanceof SheetError ? e.code : "google_down"; }
  await rpc(config, "finish_sheet_jobs", { p_id: work.id, p_lease: work.lease, p_done: done, p_error: error, p_title: title, p_tab_name: name });
  return { id: work.id, sent: error ? 0 : work.jobs.length, error };
}

/** "Test": opens the Sheet and the tab, checks the titles and that writing is allowed. Adds no line. */
export async function testSheet(config: SupabaseConfig, owner: string, c: { id: string; spreadsheetId: string; tabId: number }) {
  let error = "", title = "", name = "";
  try {
    const found = await findTab(c.spreadsheetId, c.tabId);
    title = found.title; name = found.tab.name;
    const [titles] = await readAreas(c.spreadsheetId, [head(found.tab)]);
    const language = headerLanguage(titles[0]);
    if (!language) throw new SheetError("headers_changed");
    await writeCells(c.spreadsheetId, name, [{ cells: "A1", values: [[HEADERS[language][0]]] }]);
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
