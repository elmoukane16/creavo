import { parseTags, phoneKey, type CustomerRow } from "./summary.ts";
import type { NewCustomer } from "./types.ts";

export const MAX_IMPORT_ROWS = 2000;

/** Splits CSV text into rows. Handles quotes, doubled quotes, line breaks inside quotes and ; as separator. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.split(/\r?\n/, 1)[0] ?? "";
  // French spreadsheets save with semicolons.
  const separator = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === separator) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const HEADERS: Record<keyof NewCustomer, string[]> = {
  name: ["name", "nom", "customer", "client", "full name", "nom complet"],
  phone: ["phone", "telephone", "téléphone", "tel", "numero", "numéro", "contact", "whatsapp"],
  email: ["email", "e-mail", "mail", "courriel"],
  city: ["city", "ville"],
  address: ["address", "adresse"],
  tags: ["tags", "tag", "étiquettes", "etiquettes"],
};

export interface ImportResult { customers: NewCustomer[]; skipped: number; error: string | null }

/** Rows without a name or a usable phone number, and repeats of a number, are counted as skipped. */
export function readCustomerCsv(text: string): ImportResult {
  const [header, ...rows] = parseCsv(text);
  const column = (field: keyof NewCustomer) => (header ?? []).findIndex((h) => HEADERS[field].includes(h.trim().toLowerCase()));
  const at = { name: column("name"), phone: column("phone"), email: column("email"), city: column("city"), address: column("address"), tags: column("tags") };
  const fail = (error: string): ImportResult => ({ customers: [], skipped: 0, error });
  if (at.name < 0 || at.phone < 0) return fail("The first line needs a name column and a phone column.");
  if (rows.length > MAX_IMPORT_ROWS) return fail(`Import at most ${MAX_IMPORT_ROWS} customers at a time.`);

  const seen = new Set<string>();
  const customers: NewCustomer[] = [];
  for (const row of rows) {
    // Undo the guard the export adds in front of formula-like text.
    const read = (i: number, max: number) => (i < 0 ? "" : (row[i] ?? "").trim().replace(/^'(?=[=+\-@])/, "").slice(0, max));
    const name = read(at.name, 120), phone = read(at.phone, 40);
    const key = phoneKey(phone);
    if (!name || key.length < 6 || seen.has(key)) continue;
    seen.add(key);
    customers.push({ name, phone, email: read(at.email, 200), city: read(at.city, 80), address: read(at.address, 300), tags: parseTags(read(at.tags, 500)) });
  }
  return { customers, skipped: rows.length - customers.length, error: null };
}

/** Quotes every cell and stops a spreadsheet from running typed text as a formula. Phone numbers stay as they are. */
export function cell(value: string | number) {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text) && !/^\+?[\d ().-]+$/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function customersCsv(rows: CustomerRow[]) {
  const header = ["name", "phone", "email", "city", "address", "tags", "orders", "delivered", "cancelled", "returned", "paid", "last order", "follow up"];
  const lines = rows.map(({ customer: c, stats: s }) => [
    c.name, c.phone, c.email, c.city, c.address, c.tags.join("|"), s.orders.length, s.delivered, s.cancelled, s.failed,
    s.paid.map((p) => `${p.total} ${p.currency}`).join(" + "), s.lastOrderOn ?? "", c.followUpOn ?? "",
  ].map(cell).join(","));
  return `\uFEFF${[header.map(cell).join(","), ...lines].join("\r\n")}\r\n`;
}
