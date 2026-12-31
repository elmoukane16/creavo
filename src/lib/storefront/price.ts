import { formatAmount } from "../currency.ts";
import type { PageLanguage } from "./types";

/**
 * A price the way the buyer reads it: "20 000 FCFA" in French, "FCFA 20,000" in English.
 * The merchant's dashboard keeps its own format in lib/utils.
 */
export function formatPrice(value: number, currency: string, language: PageLanguage) {
  if (language !== "fr") return formatAmount(value, currency, "en-US");

  // Both CFA francs are written FCFA in the shops.
  const text = formatAmount(value, currency, "fr-FR").replace("F\u202fCFA", "FCFA");
  // One kind of space, so the server and every browser print the same text and a price never wraps.
  return text.replace(/\s/g, "\u00a0");
}

/** The discount in whole percent, or 0 when the crossed-out price is not a real saving. */
export function discountPercent(price: number, compareAt: number | null) {
  return compareAt !== null && price > 0 && compareAt > price ? Math.floor(((compareAt - price) * 100) / compareAt) : 0;
}
