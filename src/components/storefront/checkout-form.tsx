"use client";

import * as React from "react";
import { useHydrated } from "@/lib/use-hydrated";
import { CheckCircle2, Minus, Plus } from "lucide-react";
import { Input, Label, Textarea } from "@/components/ui/input";
import { labels } from "@/lib/storefront/labels";
import { forgetSource, noteSource, placeOf, readSource } from "@/lib/storefront/source";
import { formatPrice } from "@/lib/storefront/price";
import type { PageLanguage } from "@/lib/storefront/types";
import { browserClient } from "@/lib/supabase/client";

const MAX_QUANTITY = 10;
// Taller, with a darker edge than the dashboard's fields: easier to see and tap on a phone outdoors.
const field = "h-12 border-muted/50";
const step = "grid size-12 place-items-center rounded-lg transition-colors hover:bg-cream disabled:opacity-40";

export function CheckoutForm({ slug, price, currency, language, token = "", shop = "", preview }: {
  slug: string; price: number; currency: string; language: PageLanguage;
  /** Signed by the database when the page was rendered; it times the submission. */
  token?: string; preview?: boolean;
  /** The shop of this page: a buyer who goes from one of its pages to another keeps the ad they came from. */
  shop?: string;
}) {
  const t = labels[language];
  const hydrated = useHydrated();
  const [quantity, setQuantity] = React.useState(1);
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState("");
  const [done, setDone] = React.useState<{ reference: string; total: number; currency: string } | null>(null);
  // One id per visit, so a double tap or a retry after a lost reply cannot order twice.
  const request = React.useRef("");
  // The ad this buyer came from, noted now because the address may have lost it by the time they order.
  const place = placeOf(slug, shop);
  React.useEffect(() => { if (!preview) noteSource(place); }, [place, preview]);
  // The form is much taller than the thank-you message, so bring the message to the buyer.
  const thanks = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!done) return;
    thanks.current?.focus({ preventScroll: true });
    thanks.current?.scrollIntoView({ block: "center" });
  }, [done]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview) return;
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    setSending(true);
    setError("");
    request.current ||= crypto.randomUUID();
    const source = readSource(place);
    const { data: result, error: failure } = await browserClient().rpc("place_cod_order", {
      p_slug: slug, p_name: text("name"), p_phone: text("phone"), p_city: text("city"), p_address: text("address"),
      p_quantity: quantity, p_note: text("note"), p_request: request.current, p_token: token,
      p_trap: text("website"), // a field people never see; the database refuses any order that fills it
      ...(source && { p_source: source }),
    });
    setSending(false);
    const refused = failure?.message ?? (result as { error?: string } | null)?.error;
    if (refused) return setError(t.errors[refused as keyof typeof t.errors] ?? t.errors.other);
    forgetSource(place);
    setDone(result as { reference: string; total: number; currency: string });
  }

  if (done) {
    return (
      <div ref={thanks} tabIndex={-1} role="status" className="py-6 text-center outline-none">
        <CheckCircle2 className="mx-auto size-10 text-accent-ink" />
        <p className="mt-3 text-lg font-semibold">{t.thanks}</p>
        <p className="mt-1 text-muted">{t.thanksNote}</p>
        <p className="mt-4 text-sm">{t.reference}: <strong>{done.reference}</strong></p>
        <p className="text-sm">{t.total}: <strong>{formatPrice(Number(done.total), done.currency, language)}</strong></p>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={onSubmit} className="space-y-5">
      <div><h2 className="text-xl font-semibold tracking-tight">{t.formTitle}</h2><p className="mt-1 text-sm text-muted">{t.codNote}</p></div>
      <div><Label htmlFor="name">{t.name}</Label><Input id="name" name="name" className={field} autoComplete="name" required minLength={2} maxLength={120} /></div>
      <div><Label htmlFor="phone">{t.phone}</Label><Input id="phone" name="phone" className={field} type="tel" autoComplete="tel" required minLength={6} maxLength={30} /></div>
      <div><Label htmlFor="city">{t.city}</Label><Input id="city" name="city" className={field} autoComplete="address-level2" required minLength={2} maxLength={80} /></div>
      <div><Label htmlFor="address">{t.address}</Label><Input id="address" name="address" className={field} autoComplete="street-address" required minLength={3} maxLength={300} /></div>
      <div role="group" aria-labelledby="quantity-label" className="flex items-center justify-between gap-4">
        <span id="quantity-label" className="text-sm font-medium">{t.quantity}</span>
        <div className="flex items-center rounded-lg border border-muted/50">
          <button type="button" aria-label={t.less} disabled={quantity <= 1} onClick={() => setQuantity((n) => Math.max(1, n - 1))} className={step}><Minus className="size-4" /></button>
          <output aria-live="polite" className="w-8 text-center font-semibold tabular-nums">{quantity}</output>
          <button type="button" aria-label={t.more} disabled={quantity >= MAX_QUANTITY} onClick={() => setQuantity((n) => Math.min(MAX_QUANTITY, n + 1))} className={step}><Plus className="size-4" /></button>
        </div>
      </div>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-muted underline underline-offset-4">{t.addNote}</summary>
        <Label htmlFor="note" className="sr-only">{t.note}</Label><Textarea id="note" name="note" maxLength={500} className="border-muted/50" />
      </details>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px" />
      <p className="flex items-baseline justify-between gap-4 border-t border-line pt-5 font-semibold"><span>{t.total}</span><span className="text-xl tracking-tight whitespace-nowrap">{formatPrice(price * quantity, currency, language)}</span></p>
      {error && <p role="alert" className="rounded-lg bg-accent-soft px-4 py-3 text-sm font-medium text-accent-ink">{error}</p>}
      <button type="submit" disabled={sending || preview || !hydrated} className="min-h-13 w-full rounded-lg bg-accent-ink px-4 font-semibold text-white transition hover:brightness-90 disabled:opacity-60">{sending ? t.sending : t.confirm}</button>
      <p className="text-center text-xs text-muted">{t.privacy}</p>
    </form>
  );
}
