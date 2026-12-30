import type { PageLanguage } from "./types";

/**
 * A price the way the buyer reads it: "20 000 FCFA" in French, "FCFA 20,000" in English.
 * The merchant's dashboard keeps its own format in lib/utils.
 */
export function formatPrice(value: number, currency: string, language: PageLanguage) {
  const digits = { maximumFractionDigits: value % 1 === 0 ? 0 : 2 };
  if (language !== "fr") return new Intl.NumberFormat("en-US", { style: "currency", currency, ...digits }).format(value);

  const text = currency === "XOF" || currency === "XAF"
    ? `${new Intl.NumberFormat("fr-FR", digits).format(value)} FCFA`
    : new Intl.NumberFormat("fr-FR", { style: "currency", currency, ...digits }).format(value);
  // One kind of space, so the server and every browser print the same text and a price never wraps.
  return text.replace(/\s/g, "\u00a0");
}

/** The discount in whole percent, or 0 when the crossed-out price is not a real saving. */
export function discountPercent(price: number, compareAt: number | null) {
  return compareAt !== null && price > 0 && compareAt > price ? Math.floor(((compareAt - price) * 100) / compareAt) : 0;
}
