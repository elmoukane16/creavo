/** What a line in the merchant's Sheet looks like. No secret here: shared by the site, the page and the tests. */

export type SheetLanguage = "fr" | "en";
export const HEADERS: Record<SheetLanguage, string[]> = {
  fr: ["Date", "N° commande", "Nom", "Téléphone", "Ville", "Adresse", "Pays", "Produit", "Quantité", "Total", "Devise", "Statut", "Note"],
  en: ["Date", "Order no.", "Name", "Phone", "City", "Address", "Country", "Product", "Quantity", "Total", "Currency", "Status", "Note"],
};
/** The place of each title among the thirteen. */
export const FIELD = { number: 1, phone: 3, status: 11, note: 12 } as const;

const STATUS: Record<SheetLanguage, Record<string, string>> = {
  fr: { pending: "En attente", confirmed: "Confirmée", processing: "En préparation", shipped: "Expédiée", delivered: "Livrée", returned: "Retournée", cancelled: "Annulée", refunded: "Remboursée", moved: "Autre boutique", deleted: "Supprimée" },
  en: { pending: "Pending", confirmed: "Confirmed", processing: "Processing", shipped: "Shipped", delivered: "Delivered", returned: "Returned", cancelled: "Cancelled", refunded: "Refunded", moved: "Other shop", deleted: "Deleted" },
};
export const statusWord = (status: string, language: SheetLanguage) => STATUS[language][status] ?? status;

export interface SheetOrder {
  createdAt: string; name: string; phone: string; city: string; address: string; country: string; product: string;
  quantity: number; total: number; currency: string; status: string; note: string;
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
/** A phone number keeps its +, and is sent as text so no digit is lost. Anything else that looks like a formula is made safe. */
export function phoneText(value: unknown) {
  const text = String(value ?? "").trim();
  return /^\+?[0-9() .]+(?:-[0-9() .]+)*$/.test(text) ? text : safeText(text);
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

/** One order as the thirteen cells of its line. */
export function orderRow(number: string, o: SheetOrder, language: SheetLanguage, country: (name: string) => string = (n) => n): (string | number)[] {
  return [
    dateText(o.createdAt, o.country), safeText(number), safeText(o.name), phoneText(o.phone), safeText(o.city), safeText(o.address), country(o.country),
    safeText(o.product), Number(o.quantity), Number(o.total), o.currency, statusWord(o.status, language), safeText(o.note),
  ];
}

/**
 * Where each of the thirteen titles is, whatever the order of the columns and whatever the merchant added between them.
 * Null when one is missing or there twice: writing would then fill the wrong column.
 */
export function readTitles(cells: unknown[] | undefined): { language: SheetLanguage; columns: number[] } | null {
  const shown = (cells ?? []).map((c) => String(c ?? "").trim());
  for (const language of Object.keys(HEADERS) as SheetLanguage[]) {
    const columns = HEADERS[language].map((h) => (shown.indexOf(h) === shown.lastIndexOf(h) ? shown.indexOf(h) : -1));
    if (!columns.includes(-1)) return { language, columns };
  }
  return null;
}
