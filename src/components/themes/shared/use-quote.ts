"use client";

import * as React from "react";
import type { Line } from "@/lib/shop/choices";
import type { OptionLabels } from "@/lib/shop/types";
import { browserClient } from "@/lib/supabase/client";

/** Where an order is being made: in a shop, or on one landing page of that shop. */
export interface Place { shop: string; page?: string }
export interface QuoteLine { id: string; product: string; slug: string; name: string; label: string; fullName: string; image: string; quantity: number; price: number; normal: number; total: number; offer: "" | "quantity" | "also" | "addon"; host: string | null; stock: number | null }
export interface ExtraChoice { id: string; label: string; image: string; normal: number; price: number; soldOut: boolean }
export interface Extra { host: string; product: string; name: string; slug: string; image: string; labels: OptionLabels; choices: ExtraChoice[] }
export interface AlsoCard { id: string; host: string; slug: string; name: string; price: number; image: string; options: boolean }
export interface Quote {
  currency: string; missing: string[] | null; short: string[] | null; goods: number; saved: number; delivery: number | null; total: number;
  lines: QuoteLine[]; addon?: Extra; also?: AlsoCard[];
}

/** What these lines cost now, as the database will charge them. The last answer stays on screen while a new one is on its way. */
export function useQuote(place: Place, lines: Line[] | null) {
  const key = lines ? JSON.stringify(lines) : "";
  const [answer, setAnswer] = React.useState<{ key: string; quote: Quote } | null>(null);
  const [failed, setFailed] = React.useState(false);
  const latest = React.useRef("");
  const { shop, page } = place;
  const ask = React.useCallback(async (): Promise<Quote | null> => {
    latest.current = key;
    if (!key || key === "[]") return null;
    const asked = JSON.parse(key) as Line[];
    const { data, error } = await (page ? browserClient().rpc("public_page_quote", { p_page: page, p_lines: asked }) : browserClient().rpc("public_shop_quote", { p_slug: shop, p_lines: asked }));
    // A slower answer to an earlier question is dropped.
    if (latest.current !== key) return null;
    if (error || !data || "error" in (data as object)) { setFailed(true); return null; }
    setFailed(false);
    setAnswer({ key, quote: data as Quote });
    return data as Quote;
  }, [key, page, shop]);
  React.useEffect(() => { void ask(); }, [ask]);
  return { quote: answer?.quote ?? null, /** False while the numbers on screen belong to an earlier choice. */ current: answer?.key === key, failed, ask };
}

/** Counts an offer as seen once per visit. */
export function useOfferView(shop: string, product: string | undefined, kind: "quantity" | "addon" | "also", shown: boolean) {
  React.useEffect(() => {
    if (!shown || !product) return;
    const key = `storavid-seen:${shop}:${product}:${kind}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch { /* counted again next time */ }
    // Nothing is sent until someone waits for the answer.
    browserClient().rpc("note_offer_view", { p_slug: shop, p_product: product, p_kind: kind }).then(() => undefined, () => undefined);
  }, [shop, product, kind, shown]);
}
