/** Server only: signs in to Google with STORAVID's service account. The key is never logged, returned or stored. */
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

/** A problem with a short name the merchant gets an explanation for (see SHEET_ERRORS). */
export class SheetError extends Error {
  code: string;
  constructor(code: string) { super(code); this.code = code; }
}

interface Key { client_email: string; private_key: string }
/** Online the key is a Netlify setting; on the developer's own computer it can be a file outside Git. */
function key(): Key {
  const file = process.env.GOOGLE_SERVICE_ACCOUNT_FILE;
  let text = process.env.GOOGLE_SERVICE_ACCOUNT_JSON ?? "";
  try { if (!text && file) text = readFileSync(/* turbopackIgnore: true */ file, "utf8"); } catch { /* said below */ }
  if (!text) throw new SheetError("key_missing");
  try {
    const k = JSON.parse(text) as Key;
    if (k.client_email && k.private_key) return { client_email: k.client_email, private_key: k.private_key.replace(/\\n/g, "\n") };
  } catch { /* said below */ }
  throw new SheetError("key_refused");
}
/** The address merchants share their Sheet with. Null until the key is set. */
export function googleEmail(): string | null { try { return key().client_email; } catch { return null; } }

const PATIENCE = 8000;
async function ask(url: string, init: RequestInit) {
  try { return await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(PATIENCE) }); } catch { throw new SheetError("google_down"); }
}

let pass: { token: string; until: number; email: string } | null = null;
async function token() {
  const k = key();
  if (pass && pass.email === k.client_email && pass.until > Date.now()) return pass.token;
  const now = Math.floor(Date.now() / 1000);
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: k.client_email, scope: "https://www.googleapis.com/auth/spreadsheets", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  let signature: string;
  try { signature = createSign("RSA-SHA256").update(body).sign(k.private_key, "base64url"); } catch { throw new SheetError("key_refused"); }
  const res = await ask("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${body}.${signature}` }).toString(),
  });
  if (res.status >= 500 || res.status === 429) throw new SheetError("google_down");
  if (!res.ok) throw new SheetError("key_refused");
  const { access_token, expires_in } = (await res.json()) as { access_token: string; expires_in: number };
  pass = { token: access_token, until: Date.now() + (expires_in - 300) * 1000, email: k.client_email };
  return access_token;
}

async function sheets<T>(path: string, body?: unknown, reading = body === undefined, refused = "tab_missing"): Promise<T> {
  const res = await ask(`https://sheets.googleapis.com/v4/spreadsheets/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${await token()}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.ok) return (await res.json()) as T;
  if (res.status === 401) { pass = null; throw new SheetError("key_refused"); }
  if (res.status === 429) throw new SheetError("google_busy");
  if (res.status === 403) {
    // Google answers 403 both for a Sheet that is not shared and for the Sheets API switched off in the project.
    const reason = await res.text().catch(() => "");
    if (/SERVICE_DISABLED|accessNotConfigured/.test(reason)) throw new SheetError("key_refused");
    throw new SheetError(reading ? "no_access" : "not_editor");
  }
  if (res.status === 404 || res.status === 400) throw new SheetError(res.status === 404 ? "no_access" : refused);
  throw new SheetError("google_down");
}

export type Cell = string | number | boolean;
/** Empty means: leave what is there. */
export type Write = Cell | null;
export interface Tab { id: number; name: string; rows: number; columns: number }
/** A tab's name inside an A1 address. */
const at = (tab: string, cells: string) => `'${tab.replace(/'/g, "''")}'!${cells}`;
const query = (o: Record<string, string>) => new URLSearchParams(o).toString();

export async function openSheet(id: string): Promise<{ title: string; tabs: Tab[] }> {
  const r = await sheets<{ properties: { title: string }; sheets: { properties: { sheetId: number; title: string; sheetType?: string; hidden?: boolean; gridProperties?: { rowCount: number; columnCount: number } } }[] }>(
    `${id}?${query({ fields: "properties.title,sheets.properties(sheetId,title,sheetType,hidden,gridProperties(rowCount,columnCount))" })}`);
  return { title: r.properties.title, tabs: r.sheets.map((s) => s.properties).filter((p) => (p.sheetType ?? "GRID") === "GRID" && !p.hidden).map((p) => ({ id: p.sheetId, name: p.title, rows: p.gridProperties?.rowCount ?? 1000, columns: p.gridProperties?.columnCount ?? 26 })) };
}

/** Several areas at once; each answer is its lines, without the empty ones at the end. */
export async function readAreas(id: string, areas: { tab: string; cells: string }[]): Promise<Cell[][][]> {
  const q = new URLSearchParams({ majorDimension: "ROWS", valueRenderOption: "UNFORMATTED_VALUE" });
  areas.forEach((a) => q.append("ranges", at(a.tab, a.cells)));
  const r = await sheets<{ valueRanges: { values?: Cell[][] }[] }>(`${id}/values:batchGet?${q}`);
  return r.valueRanges.map((v) => v.values ?? []);
}

/** One whole tab in a single request, found by its number, which stays the same when the merchant renames it. */
export async function readTab(id: string, tabId: number): Promise<{ name: string; rows: Cell[][] }> {
  const r = await sheets<{ valueRanges?: { valueRange: { range: string; values?: Cell[][] } }[] }>(`${id}/values:batchGetByDataFilter`,
    { dataFilters: [{ gridRange: { sheetId: tabId } }], majorDimension: "ROWS", valueRenderOption: "UNFORMATTED_VALUE" }, true);
  const found = r.valueRanges?.[0]?.valueRange;
  if (!found) throw new SheetError("tab_missing");
  const name = found.range.slice(0, found.range.lastIndexOf("!"));
  return { name: name.startsWith("'") ? name.slice(1, -1).replace(/''/g, "'") : name, rows: found.values ?? [] };
}

/**
 * RAW: Google keeps every text exactly as it is and never reads it as a formula, a date or a number.
 * The answer holds each written line as it was at that very moment, with the cells that were left alone.
 */
export async function writeCells(id: string, tab: string, data: { cells: string; values: Write[][] }[]): Promise<Cell[][][]> {
  const r = await sheets<{ responses: { updatedData?: { values?: Cell[][] } }[] }>(`${id}/values:batchUpdate`, {
    valueInputOption: "RAW", includeValuesInResponse: true, responseValueRenderOption: "UNFORMATTED_VALUE", data: data.map((d) => ({ range: at(tab, d.cells), values: d.values })),
  });
  return r.responses.map((x) => x.updatedData?.values ?? []);
}

/** INSERT_ROWS: new lines are inserted, so nothing that is already there can be written over. */
export const addRows = (id: string, tab: string, width: string, values: Write[][]) =>
  sheets(`${id}/values/${encodeURIComponent(at(tab, `A1:${width}1`))}:append?${query({ valueInputOption: "RAW", insertDataOption: "INSERT_ROWS" })}`, { values });

export const clearCells = (id: string, cells: { tab: string; cell: string }[]) =>
  sheets(`${id}/values:batchClear`, { ranges: cells.map((c) => at(c.tab, c.cell)) });

type Step = Record<string, unknown>;
/** Changes to the tab itself, all together or not at all. */
export const changeTab = (id: string, requests: Step[]) => sheets<{ replies: { addSheet?: { properties: { sheetId: number; title: string } } }[] }>(`${id}:batchUpdate`, { requests }, false, "layout_refused");

/** Steps that write a bold title, and keep codes and phone numbers as text in the lines below. */
export const titleSteps = (tabId: number, titles: { at: number; title: string; text: boolean }[]): Step[] => titles.flatMap(({ at, title, text }) => [
  { updateCells: { range: { sheetId: tabId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: at, endColumnIndex: at + 1 }, rows: [{ values: [{ userEnteredValue: { stringValue: title }, userEnteredFormat: { textFormat: { bold: true } } }] }], fields: "userEnteredValue,userEnteredFormat.textFormat.bold" } },
  ...(text ? [{ repeatCell: { range: { sheetId: tabId, startRowIndex: 1, startColumnIndex: at, endColumnIndex: at + 1 }, cell: { userEnteredFormat: { numberFormat: { type: "TEXT" } } }, fields: "userEnteredFormat.numberFormat" } }] : []),
]);
/** A new line takes the style of the line above: under the titles that is bold, so the first lines are made plain once. */
export const plainLines = (tabId: number, columns: number[]): Step[] => columns.map((x) => ({ repeatCell: { range: { sheetId: tabId, startRowIndex: 1, startColumnIndex: x, endColumnIndex: x + 1 }, cell: { userEnteredFormat: { textFormat: { bold: false } } }, fields: "userEnteredFormat.textFormat.bold" } }));
/** The titles stay in view. */
export const freezeTitles = (tabId: number): Step => ({ updateSheetProperties: { properties: { sheetId: tabId, gridProperties: { frozenRowCount: 1 } }, fields: "gridProperties.frozenRowCount" } });
