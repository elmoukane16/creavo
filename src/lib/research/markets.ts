import { currentLocale } from "../language-store.ts";
import type { SourceKind } from "./types.ts";

/** The countries research is set up for, with their ISO codes. Names match src/lib/currency.ts. */
export const MARKETS: Record<string, { iso2: string; iso3: string }> = {
  "Senegal": { iso2: "SN", iso3: "SEN" },
  "Côte d'Ivoire": { iso2: "CI", iso3: "CIV" },
  "Chad": { iso2: "TD", iso3: "TCD" },
  "Tanzania": { iso2: "TZ", iso3: "TZA" },
  "Zimbabwe": { iso2: "ZW", iso3: "ZWE" },
  "Zambia": { iso2: "ZM", iso3: "ZMB" },
  "DR Congo": { iso2: "CD", iso3: "COD" },
};
export const marketNames = Object.keys(MARKETS);

/** Local shops and classified ads that have a site for that country. */
const LOCAL: Record<string, [name: string, search: (q: string) => string][]> = {
  SN: [["Jumia Senegal", (q) => `https://www.jumia.sn/catalog/?q=${q}`], ["CoinAfrique Senegal", (q) => `https://sn.coinafrique.com/search?keyword=${q}`]],
  CI: [["Jumia Côte d'Ivoire", (q) => `https://www.jumia.ci/catalog/?q=${q}`], ["CoinAfrique Côte d'Ivoire", (q) => `https://ci.coinafrique.com/search?keyword=${q}`]],
  CD: [["CoinAfrique DR Congo", (q) => `https://cd.coinafrique.com/search?keyword=${q}`]],
  TZ: [["Jiji Tanzania", (q) => `https://jiji.co.tz/search?query=${q}`]],
  ZW: [["Classifieds Zimbabwe", (q) => `https://www.classifieds.co.zw/search?q=${q}`]],
};

export interface SearchLink { name: string; kind: SourceKind; look: string; url: string }

/**
 * Searches the merchant opens in a new tab. STORAVID does not read these sites: most block it, and a number copied
 * without being looked at is not evidence. What the merchant finds there is saved as a source.
 */
export function searchLinks(country: string, query: string): SearchLink[] {
  const market = Object.hasOwn(MARKETS, country) ? MARKETS[country] : undefined;
  const q = encodeURIComponent(query.trim());
  if (!market || !q) return [];
  const { iso2 } = market;
  return [
    { name: "Meta Ad Library", kind: "competition", look: "Who is advertising it there now, and since when", url: `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${iso2}&q=${q}&search_type=keyword_unordered` },
    { name: "Google Trends", kind: "demand", look: "Whether people search for it, and if that is rising", url: `https://trends.google.com/trends/explore?geo=${iso2}&q=${q}` },
    { name: "Google", kind: "competition", look: "Local shops that already sell it", url: `https://www.google.com/search?gl=${iso2.toLowerCase()}&q=${q}` },
    ...(LOCAL[iso2] ?? []).map(([name, search]) => ({ name, kind: "price" as const, look: "Local prices and sellers", url: search(q) })),
    { name: "TikTok", kind: "demand", look: "Videos of it, their views and comments", url: `https://www.tiktok.com/search?q=${q}` },
    { name: "YouTube", kind: "problem", look: "Comments about what goes wrong", url: `https://www.youtube.com/results?search_query=${q}` },
    { name: "Amazon reviews", kind: "problem", look: "One and two star reviews", url: `https://www.amazon.com/s?k=${q}` },
    { name: "Alibaba", kind: "supplier", look: "Factory price and smallest order", url: `https://www.alibaba.com/trade/search?SearchText=${q}` },
    { name: "AliExpress", kind: "supplier", look: "Single item price and shipping", url: `https://www.aliexpress.com/wholesale?SearchText=${q}` },
  ];
}

export const INDICATORS = [
  { id: "SP.POP.TOTL", label: "People" },
  { id: "IT.NET.USER.ZS", label: "Use the internet" },
  { id: "IT.CEL.SETS.P2", label: "Mobile lines per 100 people" },
  { id: "SP.URB.TOTL.IN.ZS", label: "Live in towns and cities" },
  { id: "NY.GDP.PCAP.PP.CD", label: "Income per person a year" },
] as const;
export type IndicatorId = (typeof INDICATORS)[number]["id"];
export interface MarketFact { id: IndicatorId; label: string; value: number; year: string; url: string }

export function factText(id: IndicatorId, value: number) {
  if (id === "SP.POP.TOTL") return `${(value / 1e6).toLocaleString(currentLocale(), { maximumFractionDigits: 1 })} million`;
  if (id === "IT.CEL.SETS.P2") return String(Math.round(value));
  if (id === "NY.GDP.PCAP.PP.CD") return `$${(Math.round(value / 100) * 100).toLocaleString(currentLocale())}`;
  return `${Math.round(value)}%`;
}

/** Reads one World Bank answer. Anything unexpected gives no fact rather than a wrong one. */
export function readFact(id: IndicatorId, iso3: string, body: unknown): MarketFact | null {
  const row = Array.isArray(body) && Array.isArray(body[1]) ? body[1][0] : null;
  const indicator = INDICATORS.find((i) => i.id === id);
  if (!indicator || row?.countryiso3code !== iso3 || typeof row.value !== "number" || !/^\d{4}$/.test(row.date)) return null;
  return { id, label: indicator.label, value: row.value, year: row.date, url: `https://data.worldbank.org/indicator/${id}?locations=${Object.values(MARKETS).find((m) => m.iso3 === iso3)!.iso2}` };
}
