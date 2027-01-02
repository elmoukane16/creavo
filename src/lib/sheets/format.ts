/** What a line in the merchant's Sheet looks like. No secret here: shared by the site, the page and the tests. */
import { countryCode, splitPhone } from "../crm/phone.ts";

export type SheetLanguage = "fr" | "en";

/** Everything STORAVID really knows about an order, in the order it is offered. `label` is what the merchant reads in the list. */
export const FIELDS = [
  { key: "order_id", title: "Order ID", label: "Order number", start: true },
  { key: "date", title: "Date", label: "Date and time of the order", start: true },
  { key: "customer_name", title: "Customer Name", label: "Customer's name", start: true },
  { key: "phone", title: "Phone", label: "Phone, international", start: true },
  { key: "city", title: "City", label: "City", start: true },
  { key: "address", title: "Address", label: "Delivery address", start: true },
  { key: "country_code", title: "Country Code", label: "Country, two letters", start: true },
  { key: "product_sku", title: "Product SKU", label: "Product code (SKU)", start: true },
  { key: "product", title: "Product", label: "Product name", start: true },
  { key: "quantity", title: "Quantity", label: "Quantity", start: true },
  { key: "cash_to_collect", title: "Cash to Collect", label: "Amount to collect on delivery", start: true },
  { key: "currency", title: "Currency", label: "Currency", start: true },
  { key: "ad_source", title: "Ad Source", label: "Ad the buyer came from", start: true },
  { key: "status", title: "Status", label: "Order status", start: true },
  { key: "store", title: "Store", label: "Store", start: true },
  { key: "note", title: "Note", label: "Buyer's note", start: true },
  { key: "local_phone", title: "Local Phone", label: "Phone, without the country code" },
  { key: "email", title: "Email", label: "Email saved in Customers" },
  { key: "country", title: "Country", label: "Country, full name" },
  { key: "variant", title: "Variant", label: "Size, colour or model" },
  { key: "unit_price", title: "Unit Price", label: "Price of one item" },
  { key: "order_total", title: "Order Total", label: "Order total, paid or not" },
  { key: "payment", title: "Payment", label: "Payment: paid or not" },
  { key: "utm_source", title: "UTM Source", label: "Source written in the link" },
  { key: "utm_campaign", title: "Campaign", label: "Ad campaign" },
  { key: "utm_content", title: "Content", label: "Ad content" },
  { key: "order_link", title: "Order Link", label: "Link to the order in STORAVID" },
] as const;
export type FieldKey = (typeof FIELDS)[number]["key"];
export interface Column { key: FieldKey; title: string }

export const fieldOf = (key: string) => FIELDS.find((f) => f.key === key);
/** The sixteen columns a new Sheet starts with. */
export const startColumns = (): Column[] => FIELDS.filter((f) => "start" in f).map(({ key, title }) => ({ key, title }));
export const MAX_TITLE = 60;
/** Taken out with a warning: a delivery team usually needs them. */
export const IMPORTANT: FieldKey[] = ["phone", "cash_to_collect", "status"];

const sameTitle = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** What is wrong with a choice of columns, as the short name of a message. Null when it can be used. */
export function columnsProblem(columns: Column[]): string | null {
  if (!columns.some((c) => c.key === "order_id")) return "order_id_needed";
  if (columns.some((c) => !c.title.trim())) return "title_empty";
  if (columns.some((c, i) => columns.some((d, j) => j < i && sameTitle(c.title, d.title)))) return "title_twice";
  return null;
}
/** Columns as they arrive from a browser: only known ones, once each, with a clean title. Null when they cannot be used. */
export function readColumns(value: unknown): Column[] | null {
  if (!Array.isArray(value) || value.length > FIELDS.length) return null;
  const columns = value.map((c) => ({ key: String((c as Column)?.key) as FieldKey, title: cleanTitle(String((c as Column)?.title ?? "")) }));
  if (columns.some((c, i) => !fieldOf(c.key) || columns.findIndex((d) => d.key === c.key) !== i)) return null;
  return columnsProblem(columns) ? null : columns;
}
/** A title is plain text: nothing at its start that a spreadsheet could take for a formula. */
export const cleanTitle = (title: string) => title.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060\ufeff]+/g, " ").trim().replace(/^[=+\-@'＝＋－＠\s]+/, "").slice(0, MAX_TITLE).trim();

/** What saving would do, for the merchant to read first. */
export function compareColumns(before: Column[], after: Column[]) {
  const had = (key: string) => before.find((c) => c.key === key), has = (key: string) => after.find((c) => c.key === key);
  const kept = after.filter((c) => had(c.key));
  return {
    added: after.filter((c) => !had(c.key)), removed: before.filter((c) => !has(c.key)),
    renamed: kept.filter((c) => had(c.key)!.title !== c.title).map((c) => ({ from: had(c.key)!.title, to: c.title })),
    moved: kept.map((c) => c.key).join() !== before.filter((c) => has(c.key)).map((c) => c.key).join(),
  };
}

const STATUS: Record<SheetLanguage, Record<string, string>> = {
  fr: { pending: "En attente", confirmed: "Confirmée", processing: "En préparation", shipped: "Expédiée", delivered: "Livrée", returned: "Retournée", cancelled: "Annulée", refunded: "Remboursée", moved: "Autre boutique", deleted: "Supprimée" },
  en: { pending: "Pending", confirmed: "Confirmed", processing: "Processing", shipped: "Shipped", delivered: "Delivered", returned: "Returned", cancelled: "Cancelled", refunded: "Refunded", moved: "Other shop", deleted: "Deleted" },
};
const PAYMENT: Record<SheetLanguage, Record<string, string>> = { fr: { unpaid: "Non payée", paid: "Payée", refunded: "Remboursée" }, en: { unpaid: "Unpaid", paid: "Paid", refunded: "Refunded" } };
export const statusWord = (status: string, language: SheetLanguage) => STATUS[language][status] ?? status;

export interface SheetItem { name: string; sku: string; variant: string; quantity: number; price: number | null }
export interface SheetOrder {
  createdAt: string; name: string; phone: string; email: string; city: string; address: string; country: string; items: SheetItem[]; total: number; currency: string;
  status: string; payment: string; note: string; store: string; adSource: string; utmSource: string; utmCampaign: string; utmContent: string; link: string;
}

/** A Sheet's id from the link a merchant copies in the browser or with "Share". */
export function spreadsheetId(link: string) {
  return /^https:\/\/docs\.google\.com\/(?:a\/[^/]+\/)?spreadsheets\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{20,120})(?:[/?#]|$)/.exec(link.trim())?.[1] ?? null;
}

/**
 * What a buyer typed, as plain text. A text that a spreadsheet could run as a formula gets an apostrophe in front, which also
 * protects the merchant after a copy or a CSV export. Line breaks and hidden characters become spaces.
 */
export function safeText(value: unknown) {
  const text = String(value ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060\ufeff]+/g, " ").trim();
  return /^[=+\-@＝＋－＠]/.test(text) ? `'${text}` : text;
}
/** As the buyer typed it. A phone number keeps its +; anything else that looks like a formula is made safe. */
function typedPhone(value: string) {
  const text = value.trim();
  return /^\+?[0-9() .]+(?:-[0-9() .]+)*$/.test(text) ? text : safeText(text);
}
/** +221771234567, always as text. With digits missing or an unknown country, exactly what the buyer typed. */
export function phoneText(phone: string, country: string) {
  const known = splitPhone(phone, country);
  return known ? `+${known.code}${known.rest}` : typedPhone(phone);
}
/** The number as it is dialled inside the country, with its first 0 where there is one. */
export function localPhone(phone: string, country: string) {
  const known = splitPhone(phone, country);
  return known ? `${known.dropZero ? "0" : ""}${known.rest}` : typedPhone(phone);
}

/** Local time where the product is sold, as 2027-01-31 18:05: reads the same everywhere and sorts correctly. */
const ZONES: Record<string, string> = {
  "Côte d'Ivoire": "Africa/Abidjan", Senegal: "Africa/Dakar", Chad: "Africa/Ndjamena", Zambia: "Africa/Lusaka", Tanzania: "Africa/Dar_es_Salaam", "DR Congo": "Africa/Kinshasa",
  Zimbabwe: "Africa/Harare", Mali: "Africa/Bamako", Guinea: "Africa/Conakry", Cameroon: "Africa/Douala", Nigeria: "Africa/Lagos", Morocco: "Africa/Casablanca", Algeria: "Africa/Algiers",
  Tunisia: "Africa/Tunis", Egypt: "Africa/Cairo", France: "Europe/Paris", Spain: "Europe/Madrid", Germany: "Europe/Berlin", "United Kingdom": "Europe/London",
  "Saudi Arabia": "Asia/Riyadh", "United Arab Emirates": "Asia/Dubai",
};
export function dateText(createdAt: string, country: string) {
  if (/^\d{4}-\d\d-\d\d$/.test(createdAt)) return createdAt;
  return new Intl.DateTimeFormat("sv-SE", { timeZone: ZONES[country] ?? "UTC", dateStyle: "short", timeStyle: "short" }).format(new Date(createdAt));
}

/** Nothing is left to collect once an order is paid, or when it will not be delivered. */
const cash = (o: SheetOrder) => (o.payment === "unpaid" && !["cancelled", "returned", "refunded"].includes(o.status) ? Number(o.total) : 0);
/** One value for each product, in the same order in every column. A single number stays a number. */
function each(items: SheetItem[], of: (i: SheetItem) => string | number | null): string | number {
  const values = items.map((i) => of(i) ?? "");
  if (values.length === 1) return typeof values[0] === "number" ? values[0] : safeText(values[0]);
  return values.every((v) => v === "") ? "" : safeText(values.map(String).join(" + "));
}

/** One cell. `country` translates a country's name. */
export function cellOf(key: FieldKey, number: string, o: SheetOrder, language: SheetLanguage, country: (name: string) => string): string | number {
  switch (key) {
    case "order_id": return safeText(number);
    case "date": return dateText(o.createdAt, o.country);
    case "customer_name": return safeText(o.name);
    case "phone": return phoneText(o.phone, o.country);
    case "local_phone": return localPhone(o.phone, o.country);
    case "email": return safeText(o.email);
    case "city": return safeText(o.city);
    case "address": return safeText(o.address);
    case "country_code": return countryCode(o.country);
    case "country": return o.country && o.country !== "Other" ? country(o.country) : "";
    case "product_sku": return each(o.items, (i) => i.sku);
    case "product": return each(o.items, (i) => i.name);
    case "variant": return each(o.items, (i) => i.variant);
    case "quantity": return each(o.items, (i) => Number(i.quantity));
    case "unit_price": return each(o.items, (i) => (i.price === null ? null : Number(i.price)));
    case "cash_to_collect": return cash(o);
    case "order_total": return Number(o.total);
    case "currency": return o.currency;
    case "payment": return PAYMENT[language][o.payment] ?? o.payment;
    case "status": return statusWord(o.status, language);
    case "store": return safeText(o.store);
    case "note": return safeText(o.note);
    case "ad_source": return safeText([o.adSource, o.utmCampaign, o.utmContent].filter(Boolean).join(" / ")); // facebook / test / video1
    case "utm_source": return safeText(o.utmSource);
    case "utm_campaign": return safeText(o.utmCampaign);
    case "utm_content": return safeText(o.utmContent);
    case "order_link": return o.link;
  }
}
export const orderRow = (columns: Column[], number: string, o: SheetOrder, language: SheetLanguage, country: (name: string) => string = (n) => n) =>
  columns.map((c) => cellOf(c.key, number, o, language, country));

/**
 * Where each column is in the tab, found by its title, whatever the merchant moved or added between them.
 * Null when one is missing or there twice: writing would then fill the wrong column.
 */
export function readTitles(cells: unknown[] | undefined, columns: Column[]): number[] | null {
  const shown = (cells ?? []).map((c) => String(c ?? "").trim());
  const places = columns.map(({ title }) => (shown.indexOf(title) === shown.lastIndexOf(title) ? shown.indexOf(title) : -1));
  return places.includes(-1) ? null : places;
}
