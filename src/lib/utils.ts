import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { formatAmount } from "./currency.ts";
import { currentLocale } from "./language-store.ts";

// The corner sizes named in globals.css, so that a later one replaces an earlier one.
const twMerge = extendTailwindMerge({ extend: { theme: { radius: ["field", "card", "panel"] } } });

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** How the merchant reads an amount. The two CFA francs show their code: "F CFA" and "FCFA" are too easy to confuse. */
export function formatCurrency(value: number, currency: string) {
  return formatAmount(value, currency, currentLocale(), { code: currency === "XOF" || currency === "XAF" });
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat(currentLocale()).format(value);
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(currentLocale(), {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
