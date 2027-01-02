/** Server only: connects a merchant's Sheet and writes their orders in it. The database decides which order goes where. */
import { orderRow, readTitles, safeText, statusWord, type Column, type FieldKey, type SheetLanguage, type SheetOrder } from "../sheets/format.ts";
import type { KnownTab } from "../sheets/types.ts";
import { translate } from "../i18n/translate.ts";
import { addRows, changeTab, clearCells, freezeTitles, openSheet, plainLines, readAreas, readTab, SheetError, titleSteps, writeCells, type Cell, type Tab, type Write } from "./google.ts";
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

/** Kept as text in the Sheet: no digit is lost if the merchant types in them. */
const TEXT: FieldKey[] = ["order_id", "phone", "local_phone", "product_sku"];
const titlesAt = (columns: Column[], places: number[]) => columns.map((c, i) => ({ at: places[i], title: c.title, text: TEXT.includes(c.key) }));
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
export async function proveSheet(config: SupabaseConfig, owner: string, sheet: string): Promise<{ title: string; tabs: Tab[]; known: Record<string, KnownTab> }> {
  const proof = await must(config, "sheet_proof", { p_owner: owner, p_sheet: sheet });
  const open = await openSheet(sheet);
  const withColumns = async () => ({ ...open, known: await rpc<Record<string, KnownTab>>(config, "sheet_known_layouts", { p_owner: owner, p_sheet: sheet }) });
  if (proof.owned) return withColumns();
  const tabs = open.tabs.slice(0, 40);
  const areas = await readAreas(sheet, tabs.map((t) => ({ tab: t.name, cells: `A1:${letter(Math.min(t.columns, 26))}${Math.min(t.rows, 500)}` })));
  const found = areas.flatMap((rows, i) => rows.flatMap((r, y) => r.flatMap((c, x) => (String(c).trim() === proof.code ? [{ tab: tabs[i].name, cell: `${letter(x + 1)}${y + 1}` }] : []))));
  if (!found.length) throw new SheetError("code_missing");
  await clearCells(sheet, found); // also shows that STORAVID is allowed to write
  await must(config, "sheet_claim", { p_owner: owner, p_sheet: sheet });
  return withColumns();
}

/** The tab by its number, which stays the same when the merchant renames it. */
async function findTab(sheet: string, tabId: number) {
  const { title, tabs } = await openSheet(sheet);
  const tab = tabs.find((t) => t.id === tabId);
  if (!tab) throw new SheetError("tab_missing");
  return { title, tab };
}

/** Writes the titles in an empty tab. A tab with anything else in it is refused and left as it is. */
async function prepareTab(sheet: string, tab: Tab, columns: Column[]) {
  const { rows } = await readTab(sheet, tab.id);
  const places = readTitles(rows[0], columns);
  if (places) return checkWriting(sheet, tab.name, columns, places);
  if (rows.some((r) => r.some((c) => String(c).trim() !== ""))) throw new SheetError("tab_not_empty");
  await changeTab(sheet, [
    ...(tab.columns < columns.length ? [{ appendDimension: { sheetId: tab.id, dimension: "COLUMNS", length: columns.length - tab.columns } }] : []),
    ...titleSteps(tab.id, titlesAt(columns, columns.map((_, i) => i))), freezeTitles(tab.id),
  ]);
}
/** Writes one title over itself: changes nothing, and fails when STORAVID may only read. */
const checkWriting = (sheet: string, tab: string, columns: Column[], places: number[]) => writeCells(sheet, tab, [{ cells: `${letter(places[0] + 1)}1`, values: [[columns[0].title]] }]);

export async function connectSheet(config: SupabaseConfig, owner: string, o: { id: string | null; storeId: string | null; sheet: string; tabId: number; language: SheetLanguage; columns: Column[] }) {
  // Asked first, so nothing is ever read or written in a Sheet this account did not prove.
  const proof = await must(config, "sheet_proof", { p_owner: owner, p_sheet: o.sheet });
  if (!proof.owned) throw new SheetError("not_proven");
  const save = (title: string, name: string, onlyCheck = false) => must(config, "sheet_connect", { p_owner: owner, p_id: o.id, p_store: o.storeId, p_sheet: o.sheet, p_title: title, p_tab: o.tabId, p_tab_name: name, p_language: o.language, p_columns: o.columns, p_only_check: onlyCheck });
  await save("", "", true);
  const { title, tab } = await findTab(o.sheet, o.tabId);
  await prepareTab(o.sheet, tab, o.columns);
  return (await save(title, tab.name)).id as string;
}

/**
 * New columns for a Sheet in use. "tab": a fresh tab gets them, and the old one stays as it is. "update": the same tab is
 * rearranged by moving whole columns, so nothing the merchant wrote is lost. Columns that are taken out stay in the Sheet, without
 * new values. The language of the statuses changes the same way. Either way every order the tab had is written again afterwards.
 */
export async function changeColumns(config: SupabaseConfig, owner: string, id: string, columns: Column[], how: "tab" | "update", language: SheetLanguage) {
  let held: Answer = {};
  for (let i = 0; ; i++) { // an order may be on its way at this moment
    held = await rpc(config, "sheet_hold", { p_owner: owner, p_id: id });
    if (held.error !== "sheet_busy" || i === 8) break;
    await pause(1000);
  }
  if (held.error) throw new SheetError(held.error);
  const { lease, spreadsheetId, tabId, tabName, columns: before, retired } = held as unknown as { lease: string; spreadsheetId: string; tabId: number; tabName: string; columns: Column[]; retired: Column[] };
  try {
    const target = how === "tab" ? await newTab(spreadsheetId, tabName, columns) : { id: Number(tabId), name: await rearrange(spreadsheetId, Number(tabId), before, columns, retired) };
    return await must(config, "sheet_columns", { p_id: id, p_lease: lease, p_tab: target.id, p_tab_name: target.name, p_columns: columns, p_language: language });
  } catch (e) {
    await rpc(config, "sheet_release", { p_id: id, p_lease: lease });
    throw e;
  }
}

async function newTab(sheet: string, like: string, columns: Column[]) {
  const names = new Set((await openSheet(sheet)).tabs.map((t) => t.name.toLowerCase())), base = like.replace(/ \(\d+\)$/, "").slice(0, 90);
  let n = 2; while (names.has(`${base} (${n})`.toLowerCase())) n++;
  // Its number is chosen here, so making the tab and writing its titles is one single step for Google.
  const id = 1 + Math.floor(Math.random() * 2_000_000_000), name = `${base} (${n})`;
  await changeTab(sheet, [{ addSheet: { properties: { sheetId: id, title: name, gridProperties: { rowCount: 1000, columnCount: Math.max(26, columns.length) } } } }, ...titleSteps(id, titlesAt(columns, columns.map((_, i) => i))), freezeTitles(id)]);
  return { id, name };
}

async function rearrange(sheet: string, tabId: number, before: Column[], after: Column[], retired: Column[]) {
  const { name, rows } = await readTab(sheet, tabId);
  const shown = (rows[0] ?? []).map((c) => String(c ?? "").trim()), titles = after.map((c) => c.title);
  /** The place of a column of ours, by the title it has now or, after a save that was cut off, the one it was about to get. */
  const places = new Map<string, number>();
  for (const c of before) {
    const now = after.find((a) => a.key === c.key)?.title, at = [c.title, now].map((t) => (t && shown.indexOf(t) === shown.lastIndexOf(t) ? shown.indexOf(t) : -1)).find((i) => i >= 0);
    if (at === undefined) throw new SheetError("headers_changed");
    places.set(c.key, at);
  }
  // Taken out earlier and wanted again: its old column is used, with everything still in it.
  for (const c of after) { const old = !places.has(c.key) && retired.find((r) => r.key === c.key), at = old ? shown.indexOf(old.title) : -1; if (at >= 0 && ![...places.values()].includes(at)) places.set(c.key, at); }
  const ours = new Map([...places].map(([key, at]) => [at, key])), wanted = new Set<string>(after.map((c) => c.key));
  const width = Math.max(shown.length, ...rows.map((r) => r.length));
  const now = Array.from({ length: width }, (_, i) => (ours.has(i) && wanted.has(ours.get(i)!) ? ours.get(i)! : `#${i}`));
  // A title may not be the same as the one of a column that stays, whether the merchant's own or one taken out just now.
  if (now.some((c, i) => c.startsWith("#") && titles.includes(shown[i] ?? ""))) throw new SheetError("title_taken");
  // The merchant's own columns keep their place; ours fill the places ours had, and new ones come after the last of them.
  const queue = after.map((c) => c.key as string), slots = now.filter((c) => !c.startsWith("#")).length;
  let used = 0; const goal: string[] = [];
  for (const c of now) { if (c.startsWith("#")) { goal.push(c); continue; } goal.push(queue[used++]); if (used === slots) goal.push(...queue.slice(slots)); }
  if (!slots) goal.push(...queue);
  const steps: Record<string, unknown>[] = [], current = [...now];
  goal.forEach((c, i) => {
    const range = (at: number) => ({ sheetId: tabId, dimension: "COLUMNS", startIndex: at, endIndex: at + 1 }), from = current.indexOf(c);
    if (from === i) return;
    if (from < 0) { steps.push({ insertDimension: { range: range(i), inheritFromBefore: false } }); current.splice(i, 0, c); return; }
    steps.push({ moveDimension: { source: range(from), destinationIndex: i } }); current.splice(i, 0, ...current.splice(from, 1));
  });
  await changeTab(sheet, [...steps, ...titleSteps(tabId, titlesAt(after, after.map((c) => goal.indexOf(c.key)))), freezeTitles(tabId)]);
  return name;
}

interface Job { id: number; version: number; action: "write" | "moved" | "deleted"; orderId: string; number: string | null; order?: SheetOrder }
interface Work { id: string; lease: string; spreadsheetId: string; tabId: number; columns: Column[]; language: SheetLanguage; jobs: Job[] }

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
    const { columns, language } = work, places = readTitles(rows[0], columns);
    if (!places) throw new SheetError("headers_changed");
    const last = Math.max(...places) + 1, numberAt = places[columns.findIndex((c) => c.key === "order_id")];
    const numberOf = (row: Cell[] | undefined) => String(row?.[numberAt] ?? "").trim();
    const lines = new Map<string, number>();
    rows.forEach((r, i) => { const n = numberOf(r); if (i > 0 && n && !lines.has(n)) lines.set(n, i); });
    /** The cells of one order at their places; every other column is left alone. */
    const spread = (cells: Write[]) => { const row: Write[] = Array(last).fill(null); places.forEach((at, i) => { row[at] = cells[i]; }); return row; };
    const line = (i: number) => `A${i + 1}:${letter(last)}${i + 1}`;
    const changes: { job: Job; number: string; at: number; values: Write[] }[] = [], added: Write[][] = [];
    for (const job of todo) {
      const number = safeText(job.number ?? ""), at = lines.get(number);
      if (job.action !== "write" || !job.order) {
        if (at) changes.push({ job, number, at, values: spread(columns.map((c) => (c.key === "status" ? statusWord(job.action, language) : null))) });
        continue;
      }
      const cells: Write[] = orderRow(columns, job.number!, job.order, language, (country) => translate(language, country));
      if (!at) { added.push(spread(cells)); continue; }
      // The merchant's own words in the note stay when STORAVID has nothing to put there.
      columns.forEach((c, i) => { if (c.key === "order_id" || (c.key === "note" && cells[i] === "")) cells[i] = null; });
      changes.push({ job, number, at, values: spread(cells) });
    }
    todo = [];
    if (added.length) {
      await addRows(work.spreadsheetId, tab.name, letter(last), added); // first: inserting at the end moves no line above
      if (rows.length <= 1) await changeTab(work.spreadsheetId, plainLines(work.tabId, places)).catch(() => null); // only looks: never a reason to send again
    }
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
export async function testSheet(config: SupabaseConfig, owner: string, c: { id: string; spreadsheetId: string; tabId: number; columns: Column[] }) {
  let error = "", title = "", name = "";
  try {
    const found = await findTab(c.spreadsheetId, c.tabId);
    title = found.title; name = found.tab.name;
    const [[first]] = await readAreas(c.spreadsheetId, [titleLine(found.tab)]);
    const places = readTitles(first, c.columns);
    if (!places) throw new SheetError("headers_changed");
    await checkWriting(c.spreadsheetId, name, c.columns, places);
  } catch (e) { error = e instanceof SheetError ? e.code : "google_down"; }
  await rpc(config, "sheet_tested", { p_owner: owner, p_id: c.id, p_error: error, p_title: title, p_tab_name: name });
  if (error) throw new SheetError(error);
}

/** The connection, only if it belongs to this account. */
export async function ownConnection(config: SupabaseConfig, owner: string, id: string) {
  const res = await fetch(`${config.url}/rest/v1/sheet_connections?select=id,spreadsheet_id,tab_id,columns&id=eq.${encodeURIComponent(id)}&owner_id=eq.${encodeURIComponent(owner)}`, {
    cache: "no-store", headers: { apikey: config.serviceKey, Authorization: `Bearer ${config.serviceKey}` },
  });
  const row = res.ok ? ((await res.json()) as { id: string; spreadsheet_id: string; tab_id: number; columns: Column[] }[])[0] : undefined;
  if (!row) throw new SheetError("not_found");
  return { id: row.id, spreadsheetId: row.spreadsheet_id, tabId: Number(row.tab_id), columns: row.columns };
}

export const changeSheet = (config: SupabaseConfig, owner: string, id: string, action: string) => must(config, "sheet_change", { p_owner: owner, p_id: id, p_action: action });
