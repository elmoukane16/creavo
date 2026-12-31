"use client";

import Link from "next/link";
import { ShoppingCart, Trash2 } from "lucide-react";
import { shopLabels } from "@/lib/shop/labels";
import { mediaUrl } from "@/lib/shop/links";
import { formatPrice } from "@/lib/storefront/price";
import type { PageLanguage } from "@/lib/storefront/types";
import { shopButton } from "./shop-home";
import { Stepper } from "./stepper";
import { usePricedCart } from "./use-priced-cart";

export function CartNotices({ removed, failed, kept, onRetry, language }: { removed: (string | null)[]; failed: boolean; kept: boolean; onRetry: () => void; language: PageLanguage }) {
  const t = shopLabels[language];
  return (
    <div role="status" className="space-y-3 empty:hidden">
      {removed.length > 0 && <p className="rounded-lg bg-accent-soft px-4 py-3 text-sm font-medium text-accent-ink">{t.gone(removed.map((n) => n ?? t.goneUnknown).join(", "))}</p>}
      {failed && <p className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-accent-soft px-4 py-3 text-sm font-medium text-accent-ink">{t.loadFailed} <button type="button" onClick={onRetry} className="min-h-11 underline underline-offset-4">{t.retry}</button></p>}
      {!kept && <p className="rounded-lg bg-cream px-4 py-3 text-sm">{t.notSaved}</p>}
    </div>
  );
}

export function EmptyCart({ shop, language }: { shop: string; language: PageLanguage }) {
  const t = shopLabels[language];
  return (
    <div className="py-14 text-center">
      <ShoppingCart className="mx-auto size-10 text-muted" />
      <p className="mt-4 text-lg font-medium">{t.empty}</p>
      <Link href={`/s/${shop}/products`} prefetch={false} className={`${shopButton} mt-6`}>{t.shopNow}</Link>
    </div>
  );
}

export function CartView({ shop, currency, language }: { shop: string; currency: string; language: PageLanguage }) {
  const t = shopLabels[language];
  const { priced, failed, removed, refresh, change, kept } = usePricedCart(shop);
  const price = (n: number) => formatPrice(n, currency, language);
  return (
    <div className="space-y-5">
      <CartNotices removed={removed} failed={failed} kept={kept} onRetry={() => void refresh()} language={language} />
      {!priced ? !failed && <p role="status" className="py-10 text-muted">{t.loading}</p>
        : priced.items.length === 0 ? <EmptyCart shop={shop} language={language} /> : (
          <>
            <ul className="divide-y divide-line border-y border-line">
              {priced.items.map(({ product: p, quantity }) => (
                <li key={p.id} className="flex gap-4 py-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(p.image)} alt="" width={80} height={80} className="size-20 shrink-0 rounded-lg bg-cream object-cover" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/s/${shop}/products/${p.slug}`} prefetch={false} className="font-medium hover:underline">{p.name}</Link>
                    <p className="text-sm text-muted">{price(p.price)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Stepper value={quantity} onChange={(n) => change(p.id, n)} language={language} name={p.name} />
                      <button type="button" aria-label={`${t.remove}: ${p.name}`} onClick={() => change(p.id, 0)} className="grid size-11 place-items-center rounded-lg text-muted hover:bg-cream"><Trash2 className="size-4" /></button>
                      <span className="ml-auto font-semibold tabular-nums">{price(p.price * quantity)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <p className="flex items-baseline justify-between text-lg font-semibold"><span>{t.total}</span><span className="tabular-nums">{price(priced.total)}</span></p>
            <Link href={`/s/${shop}/checkout`} prefetch={false} className={`${shopButton} w-full`}>{t.checkout}</Link>
            <p className="text-center text-sm text-muted">{t.cod}</p>
            <p className="text-center"><Link href={`/s/${shop}/products`} prefetch={false} className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">{t.continue}</Link></p>
          </>
        )}
    </div>
  );
}
