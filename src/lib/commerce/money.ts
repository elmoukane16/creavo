import { formatCurrency } from "@/lib/utils";

/** With several currencies in use, their codes are shown: XOF and XAF would otherwise read "F CFA" and "FCFA". */
export function formatMoney(value: number, currency: string, mixed: boolean) {
  if (!mixed) return formatCurrency(value, currency);
  return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: value % 1 === 0 ? 0 : 2 }).format(value);
}
