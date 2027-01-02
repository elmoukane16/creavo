"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Input, Label, Textarea } from "@/components/ui/input";
import { shopLabels } from "@/lib/shop/labels";
import { labels } from "@/lib/storefront/labels";
import { formatPrice } from "@/lib/storefront/price";
import type { PageLanguage } from "@/lib/storefront/types";
import { forgetSource, readSource } from "@/lib/storefront/source";
import { browserClient } from "@/lib/supabase/client";
import { CartNotices, EmptyCart } from "./cart-view";
import { shopButton } from "./shop-home";
import { usePricedCart } from "./use-priced-cart";

const field = "h-12 border-muted/50";
type Answer = { reference: string; total: number; currency: string } | { error: string; ids?: string[]; total?: number };

export function ShopCheckout({ shop, currency, language, token }: { shop: string; currency: string; language: PageLanguage; token: string }) {
  const t = shopLabels[language];
  const f = labels[language];
  const { priced, failed, removed, refresh, clear, kept } = usePricedCart(shop);
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState("");
  const [done, setDone] = React.useState<{ reference: string; total: number; currency: string } | null>(null);
  // One id per visit, so a double tap or a retry after a lost reply cannot order twice.
  const request = React.useRef("");
  const lock = React.useRef(false);
  const thanks = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (done) { thanks.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); } }, [done]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current || !priced?.items.length) return;
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    lock.current = true;
    setSending(true);
    setError("");
    request.current ||= crypto.randomUUID();
    const source = readSource(`s-${shop}`);
    try {
      const { data: result, error: failure } = await browserClient().rpc("place_store_order", {
        p_slug: shop, p_lines: priced.items.map((i) => ({ id: i.product.id, quantity: i.quantity })), p_total: priced.total,
        p_name: text("name"), p_phone: text("phone"), p_city: text("city"), p_address: text("address"), p_note: text("note"),
        p_request: request.current, p_token: token,
        p_trap: text("website"), // a field people never see; the database refuses any order that fills it
        ...(source && { p_source: source }),
      });
      const answer = result as Answer | null;
      if (failure || !answer) setError(f.errors.other);
      else if (!("error" in answer)) {
        setDone(answer);
        forgetSource(`s-${shop}`);
        clear();
      } else if (answer.error === "price_changed" || answer.error === "unavailable") {
        // A removed product is named in a notice; a new price on what is left is said here.
        const now = await refresh();
        if (now && priced.items.some((i) => now.some((p) => p.id === i.product.id && p.price !== i.product.price))) setError(t.priceChanged);
      } else setError(answer.error === "invalid_cart" ? t.badCart : f.errors[answer.error as keyof typeof f.errors] ?? f.errors.other);
    } catch {
      setError(f.errors.other);
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  if (done) {
    return (
      <div ref={thanks} tabIndex={-1} role="status" className="py-12 text-center outline-none">
        <CheckCircle2 className="mx-auto size-12 text-[var(--shop)]" />
        <p className="mt-4 text-xl font-semibold">{f.thanks}</p>
        <p className="mt-1 text-muted">{f.thanksNote}</p>
        <p className="mt-5">{f.reference}: <strong>{done.reference}</strong></p>
        <p>{f.total}: <strong>{formatPrice(Number(done.total), done.currency, language)}</strong></p>
        <Link href={`/s/${shop}/products`} prefetch={false} className={`${shopButton} mt-7`}>{t.continue}</Link>
      </div>
    );
  }

  const notices = <CartNotices removed={removed} failed={failed} kept={kept} onRetry={() => void refresh()} language={language} />;
  if (!priced) return <>{notices}{!failed && <p role="status" className="py-10 text-muted">{t.loading}</p>}</>;
  if (!priced.items.length) return <>{notices}<EmptyCart shop={shop} language={language} /></>;

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {notices}
      <section aria-labelledby="summary" className="rounded-xl bg-cream p-5">
        <div className="mb-2 flex items-center justify-between"><h2 id="summary" className="font-semibold">{t.summary}</h2><Link href={`/s/${shop}/cart`} prefetch={false} className="flex min-h-11 items-center text-sm underline underline-offset-4">{t.backToCart}</Link></div>
        <ul className="space-y-2 text-sm">{priced.items.map(({ product: p, quantity }) => <li key={p.id} className="flex justify-between gap-4"><span className="min-w-0">{quantity} × {p.name}</span><span className="tabular-nums">{formatPrice(p.price * quantity, currency, language)}</span></li>)}</ul>
      </section>
      <p className="text-sm text-muted">{f.codNote}</p>
      <div><Label htmlFor="name">{f.name}</Label><Input id="name" name="name" className={field} autoComplete="name" required minLength={2} maxLength={120} /></div>
      <div><Label htmlFor="phone">{f.phone}</Label><Input id="phone" name="phone" className={field} type="tel" autoComplete="tel" required minLength={6} maxLength={30} /></div>
      <div><Label htmlFor="city">{f.city}</Label><Input id="city" name="city" className={field} autoComplete="address-level2" required minLength={2} maxLength={80} /></div>
      <div><Label htmlFor="address">{f.address}</Label><Input id="address" name="address" className={field} autoComplete="street-address" required minLength={3} maxLength={300} /></div>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-muted underline underline-offset-4">{f.addNote}</summary>
        <Label htmlFor="note" className="sr-only">{f.note}</Label><Textarea id="note" name="note" maxLength={500} className="border-muted/50" />
      </details>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px" />
      <p className="flex items-baseline justify-between gap-4 border-t border-line pt-5 font-semibold"><span>{f.total}</span><span className="whitespace-nowrap text-xl tabular-nums">{formatPrice(priced.total, currency, language)}</span></p>
      {error && <p role="alert" className="rounded-lg bg-accent-soft px-4 py-3 text-sm font-medium text-accent-ink">{error}</p>}
      <button type="submit" disabled={sending} className={`${shopButton} w-full`}>{sending ? f.sending : f.confirm}</button>
      <p className="text-center text-xs text-muted">{f.privacy}</p>
    </form>
  );
}
