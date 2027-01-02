"use client";

import * as React from "react";
import { toInternational } from "@/lib/crm/phone";
import type { Line } from "@/lib/shop/choices";
import { themeLabels } from "@/lib/shop/labels-theme";
import { labels } from "@/lib/storefront/labels";
import { forgetSource, readSource } from "@/lib/storefront/source";
import { browserClient } from "@/lib/supabase/client";
import type { ShopBasics } from "./pieces";
import { useOfferView, useQuote, type Place, type Quote } from "./use-quote";

export type Values = Record<"name" | "phone" | "city" | "address" | "place", string>;
export interface Placed { id: string; reference: string; total: number; currency: string }
const KEPT = 30 * 60_000;
const placedKey = (p: Place) => `storavid-placed:${p.shop}:${p.page ?? ""}`;
/** The thank-you page survives a reload for as long as its offer does. */
function readPlaced(place: Place): Placed | null {
  try { const { at, ...placed } = JSON.parse(sessionStorage.getItem(placedKey(place)) ?? "null") ?? {}; return at && Date.now() - at < KEPT ? placed as Placed : null; } catch { return null; }
}
export const keepPlaced = (place: Place, placed: Placed) => { try { sessionStorage.setItem(placedKey(place), JSON.stringify({ ...placed, at: Date.now() })); } catch { /* shown until the page closes */ } };
export const forgetPlaced = (place: Place) => { try { sessionStorage.removeItem(placedKey(place)); } catch { /* nothing kept */ } };

/** The one order form of every theme and landing page. Prices, stock and the total are the database's; this only sends and shows. */
export function useOrder({ shop, place, main, token, onGone, onPlaced, button }: { shop: ShopBasics; place: Place; main: Line[] | null; token: string; onGone?: (ids: string[]) => void; onPlaced?: () => void; /** Which button opened the form, on a landing page. */ button?: () => string }) {
  const t = themeLabels[shop.language], f = labels[shop.language];
  const [extra, setExtra] = React.useState<{ id: string; host: string } | null>(null);
  const lines = main && [...main, ...(extra ? [{ id: extra.id, quantity: 1, offer: "addon" as const, host: extra.host }] : [])];
  const { quote, current, failed, ask } = useQuote(place, lines);
  // Typed once, shown in every form of the page.
  const [values, setValues] = React.useState<Values>({ name: "", phone: "", city: "", address: "", place: "" });
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [placed, setPlaced] = React.useState<Placed | null>(null);
  // One id per visit, so a double tap or a retry after a lost reply cannot order twice.
  const request = React.useRef("");
  const lock = React.useRef(false);
  const { shop: slug, page } = place;
  React.useEffect(() => { setPlaced(readPlaced({ shop: slug, page })); }, [slug, page]);
  useOfferView(slug, quote?.addon?.host, "addon", !!quote?.addon);

  // Whatever cannot be bought any more leaves the order, and the buyer is told.
  React.useEffect(() => {
    if (!current || !quote?.missing) return;
    if (extra && quote.missing.includes(extra.id)) setExtra(null);
    const gone = quote.missing.filter((id) => id !== extra?.id);
    if (gone.length) { setNotice(t.gone); onGone?.(gone); }
  }, [quote, current]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(form: HTMLFormElement, shown: Quote | null = quote) {
    if (lock.current || !lines?.length || !shown || !current) return;
    const data = new FormData(form);
    const text = (name: keyof Values) => values[name].trim();
    // "Ville et adresse" in one field: the city is what comes before the first comma.
    const where = text("place"), city = where ? where.split(",")[0].trim().slice(0, 80) : text("city"), address = where || text("address");
    lock.current = true;
    setSending(true); setError(""); setNotice("");
    request.current ||= crypto.randomUUID();
    const source = readSource(`s-${slug}`);
    const phone = text("phone");
    try {
      const args = {
        p_lines: lines, p_total: shown.total, p_name: text("name"), p_phone: toInternational(phone, shop.country ?? "") ?? phone, p_city: city, p_address: address, p_note: "",
        p_request: request.current, p_token: token, p_trap: String(data.get("website") ?? ""), // a field people never see; the database refuses any order that fills it
        ...(source && { p_source: source }),
      };
      const { data: result, error: failure } = await (page ? browserClient().rpc("place_page_order", { p_page: page, ...args, p_button: button?.() ?? "" }) : browserClient().rpc("place_store_order", { p_slug: slug, ...args }));
      const answer = result as Placed | { error: string } | null;
      if (failure || !answer) setError(f.errors.other);
      else if (!("error" in answer)) {
        const done = { ...answer, total: Number(answer.total) };
        keepPlaced(place, done);
        forgetSource(`s-${slug}`);
        setPlaced(done);
        onPlaced?.();
      } else if (answer.error === "price_changed" || answer.error === "unavailable") { await ask(); if (answer.error === "price_changed") setError(t.changed); }
      else setError(answer.error === "not_enough" ? t.notEnough : answer.error === "zero_total" ? t.zero : f.errors[answer.error as keyof typeof f.errors] ?? f.errors.other);
    } catch { setError(f.errors.other); } finally { lock.current = false; setSending(false); }
  }
  return { t, shop, place, quote, current, failed, ask, extra, setExtra, /** Back to the page for another order, which gets its own number. */ again: () => { forgetPlaced(place); request.current = ""; setPlaced(null); setExtra(null); }, values, setValue: (name: keyof Values, value: string) => setValues((v) => ({ ...v, [name]: value })), sending, error, notice, placed, submit };
}
export type Order = ReturnType<typeof useOrder>;
