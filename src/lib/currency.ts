/**
 * Countries and currencies for all of STORAVID: forms, landing pages, checkout, orders and reports read from here.
 * Codes and countries are checked against ISO 4217 (list of 2026-09-17). Nothing falls back to USD.
 */
interface Currency { name: string; /** As shoppers there read it. */ symbol: string }
interface Country { /** What a new product or store starts in. */ currency: string; /** What a new shop there is written in. */ language?: "fr"; /** Other currencies in daily use, for the merchant to choose from. */ alsoUsed?: string[] }

export const CURRENCIES: Record<string, Currency> = {
  XOF: { name: "West African CFA franc", symbol: "F\u202fCFA" },
  XAF: { name: "Central African CFA franc", symbol: "FCFA" },
  ZMW: { name: "Zambian kwacha", symbol: "K" },
  TZS: { name: "Tanzanian shilling", symbol: "TSh" },
  CDF: { name: "Congolese franc", symbol: "FC" },
  ZWG: { name: "Zimbabwe Gold", symbol: "ZiG" },
  GNF: { name: "Guinean franc", symbol: "GNF" },
  NGN: { name: "Nigerian naira", symbol: "₦" },
  MAD: { name: "Moroccan dirham", symbol: "DH" },
  DZD: { name: "Algerian dinar", symbol: "DA" },
  TND: { name: "Tunisian dinar", symbol: "DT" },
  EGP: { name: "Egyptian pound", symbol: "E£" },
  EUR: { name: "Euro", symbol: "€" },
  GBP: { name: "British pound", symbol: "£" },
  USD: { name: "US dollar", symbol: "$" },
  CAD: { name: "Canadian dollar", symbol: "CA$" },
  SAR: { name: "Saudi riyal", symbol: "SAR" },
  AED: { name: "UAE dirham", symbol: "AED" },
};

const COUNTRIES: Record<string, Country> = {
  "Côte d'Ivoire": { currency: "XOF", language: "fr" },
  "Senegal": { currency: "XOF", language: "fr" },
  "Chad": { currency: "XAF", language: "fr" },
  "Zambia": { currency: "ZMW" },
  "Tanzania": { currency: "TZS" },
  "DR Congo": { currency: "CDF", language: "fr", alsoUsed: ["USD"] },
  // Most selling is in US dollars, so it starts there; a price meant in dollars must not be published in ZiG.
  "Zimbabwe": { currency: "USD", alsoUsed: ["ZWG"] },
  "Mali": { currency: "XOF", language: "fr" },
  "Guinea": { currency: "GNF", language: "fr" },
  "Cameroon": { currency: "XAF", language: "fr" },
  "Gabon": { currency: "XAF", language: "fr" },
  "Congo": { currency: "XAF", language: "fr" },
  "Burkina Faso": { currency: "XOF", language: "fr" },
  "Benin": { currency: "XOF", language: "fr" },
  "Togo": { currency: "XOF", language: "fr" },
  "Niger": { currency: "XOF", language: "fr" },
  "Nigeria": { currency: "NGN" },
  "Morocco": { currency: "MAD", language: "fr" },
  "Algeria": { currency: "DZD", language: "fr" },
  "Tunisia": { currency: "TND", language: "fr" },
  "Egypt": { currency: "EGP" },
  "France": { currency: "EUR", language: "fr" },
  "Spain": { currency: "EUR" },
  "Germany": { currency: "EUR" },
  "United Kingdom": { currency: "GBP" },
  "USA": { currency: "USD" },
  "Canada": { currency: "CAD" },
  "Saudi Arabia": { currency: "SAR" },
  "United Arab Emirates": { currency: "AED" },
};

/** "Other" has no currency on purpose: the merchant chooses it. */
export const countryNames = [...Object.keys(COUNTRIES), "Other"];
const configOf = (country: string) => (Object.hasOwn(COUNTRIES, country) ? COUNTRIES[country] : undefined);

/** Empty when the country is unknown. There is no fallback. */
export const currencyOf = (country: string) => configOf(country)?.currency ?? "";

/** The language to suggest for a shop there. English when the country is not mostly French-speaking. */
export const languageOf = (country: string): "fr" | "en" => configOf(country)?.language ?? "en";

/** "ZMW — Zambian kwacha (K)". The CFA francs already say it in their name, which must fit on a phone. */
export function currencyLabel(code: string) {
  const currency = Object.hasOwn(CURRENCIES, code) ? CURRENCIES[code] : undefined;
  if (!currency) return code;
  return `${code} — ${currency.name}${currency.symbol === code || currency.name.includes("CFA") ? "" : ` (${currency.symbol})`}`;
}

/** Everything a form can offer: the usual list plus any other currency in use, so an existing one is never shown as another. */
export const currencyOptions = (...inUse: string[]) => [...new Set([...Object.keys(CURRENCIES), ...inUse.filter(Boolean)])];

/** Moves a draft to another country. The currency follows, unless it was picked by hand or belongs to a saved product. */
export function withCountry<T extends { targetCountry: string; currency: string }>(draft: T, targetCountry: string, keepCurrency: boolean): T {
  return { ...draft, targetCountry, currency: keepCurrency ? draft.currency : currencyOf(targetCountry) };
}

/** What to tell the merchant under a currency field. */
export function currencyNote({ country, currency, saved }: { country: string; currency: string; saved?: { currency: string } }): string {
  if (saved && currency !== saved.currency) return `The price is not converted from ${saved.currency}. Check it before saving.`;
  if (!country) return "Choose the country first.";
  const { currency: usual, alsoUsed = [] } = configOf(country) ?? { currency: "" };
  if (!usual) return "Choose the currency your buyers pay in.";
  const used = [usual, ...alsoUsed];
  if (alsoUsed.length && used.includes(currency)) return `${used.join(" and ")} are both used in ${country}. Choose the one your buyers pay in.`;
  if (!currency || currency === usual) return `The official currency of ${country}.`;
  return saved
    ? `${country} uses ${used.join(" or ")}, but this product is priced in ${currency}. It stays that way unless you choose another currency.`
    : `${country} uses ${used.join(" or ")}, not ${currency}.`;
}

/** An amount with the local symbol, or with the code when the symbol could be mistaken for another currency's. */
export function formatAmount(value: number, currency: string, locale: "en-US" | "fr-FR", { code = false, compact = false } = {}) {
  const symbol = Object.hasOwn(CURRENCIES, currency) ? CURRENCIES[currency].symbol : currency;
  return new Intl.NumberFormat(locale, {
    style: "currency", currency, currencyDisplay: code ? "code" : "symbol",
    ...(compact ? { notation: "compact", maximumFractionDigits: 2 } : { maximumFractionDigits: value % 1 === 0 ? 0 : 2 }),
  }).formatToParts(value).map((p) => (p.type === "currency" && !code ? symbol : p.value)).join("");
}
