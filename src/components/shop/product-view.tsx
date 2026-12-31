import { Check, Truck } from "lucide-react";
import { shopLabels } from "@/lib/shop/labels";
import { mediaUrl } from "@/lib/shop/links";
import type { PublicShop, ShopProduct } from "@/lib/shop/types";
import { labels } from "@/lib/storefront/labels";
import { discountPercent, formatPrice } from "@/lib/storefront/price";
import { cn } from "@/lib/utils";
import { AddToCart } from "./add-to-cart";

export function ProductView({ shop, product: p }: { shop: PublicShop; product: ShopProduct }) {
  const t = shopLabels[shop.language];
  const f = labels[shop.language];
  const discount = discountPercent(p.price, p.compareAtPrice);
  const round = shop.layout === "classic" && "rounded-xl";
  return (
    <article className="mx-auto grid w-full max-w-6xl gap-8 px-4 pt-5 @3xl:grid-cols-2 @3xl:gap-12 @3xl:px-8 @3xl:pt-9">
      {/* Swiped sideways on phones, stacked on wide screens. */}
      <ul className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 @3xl:mx-0 @3xl:grid @3xl:gap-4 @3xl:overflow-visible @3xl:px-0">
        {p.images.map((src, i) => (
          <li key={src} className={cn("shrink-0 snap-center @3xl:w-auto", p.images.length > 1 ? "w-[88%]" : "w-full")}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl(src)} alt={i === 0 ? p.name : `${p.name}, ${t.photo(i + 1)}`} width={1080} height={1080} fetchPriority={i === 0 ? "high" : undefined} loading={i === 0 ? "eager" : "lazy"} className={cn("aspect-square w-full bg-cream object-cover", round)} />
          </li>
        ))}
      </ul>
      <div className="@3xl:sticky @3xl:top-8 @3xl:self-start">
        <h1 className="text-2xl font-semibold tracking-tight text-balance @3xl:text-4xl">{p.name}</h1>
        <p className="mt-3 flex flex-wrap items-baseline gap-3">
          <span className="text-3xl font-semibold tracking-tight">{formatPrice(p.price, shop.currency, shop.language)}</span>
          {discount > 0 && <s className="text-muted">{formatPrice(p.compareAtPrice!, shop.currency, shop.language)}</s>}
        </p>
        {p.soldOut ? <p className="mt-6 rounded-lg bg-cream px-4 py-3 font-semibold">{t.soldOut}</p> : <AddToCart id={p.id} name={p.name} shop={shop.slug} language={shop.language} />}
        <p className="mt-5 flex items-center gap-2 text-sm font-medium"><Truck className="size-4 text-[var(--shop)]" aria-hidden /> {f.cod}</p>
        <p className="mt-1 whitespace-pre-line text-sm text-muted">{shop.deliveryNote}</p>
        {p.benefits.length > 0 && <section className="mt-8"><h2 className="mb-3 font-semibold">{f.benefits}</h2><ul className="space-y-2">{p.benefits.map((b) => <li key={b} className="flex gap-2"><Check className="mt-1 size-4 shrink-0 text-[var(--shop)]" aria-hidden />{b}</li>)}</ul></section>}
        {p.description && <section className="mt-8"><h2 className="mb-3 font-semibold">{f.description}</h2><p className="max-w-prose whitespace-pre-line text-muted">{p.description}</p></section>}
        {p.features.length > 0 && <section className="mt-8"><h2 className="mb-3 font-semibold">{t.features}</h2><ul className="list-disc space-y-1 pl-5 text-muted">{p.features.map((x) => <li key={x}>{x}</li>)}</ul></section>}
      </div>
    </article>
  );
}
