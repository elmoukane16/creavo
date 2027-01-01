"use client";

import * as React from "react";
import { crmLabels } from "@/lib/crm/labels";
import type { Money } from "@/lib/crm/summary";
import { formatAmount } from "@/lib/currency";
import { useLanguage } from "@/lib/language";

/** The CRM's texts, dates and amounts in the merchant's language. */
export function useCrm() {
  const language = useLanguage();
  return React.useMemo(() => {
    const locale = language === "fr" ? "fr-FR" : "en-US";
    return {
      language, t: crmLabels[language],
      date: (iso: string) => new Date(iso).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }),
      money: (amounts: Money[]) => amounts.map((m) => formatAmount(m.total, m.currency, locale, { code: m.currency === "XOF" || m.currency === "XAF" })).join(" · "),
    };
  }, [language]);
}

const PHONE = "(max-width: 767px)"; // where the shared table turns into stacked rows
const watch = (notify: () => void) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
export const useIsPhone = () => React.useSyncExternalStore(watch, () => window.matchMedia(PHONE).matches, () => false);

/** Today on the merchant's clock, as yyyy-mm-dd, or a number of days later. */
export function today(plusDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + plusDays);
  return d.toLocaleDateString("sv-SE");
}
