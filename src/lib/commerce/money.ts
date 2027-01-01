import { currentLocale } from "../language-store.ts";
import { formatAmount } from "@/lib/currency";
import { formatCurrency } from "@/lib/utils";

/** With several currencies in use, all of them show their code. */
export function formatMoney(value: number, currency: string, mixed: boolean) {
  if (!mixed) return formatCurrency(value, currency);
  return formatAmount(value, currency, currentLocale(), { code: true });
}
