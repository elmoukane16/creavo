"use client";

import * as React from "react";
import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import { useCart } from "@/components/shop/cart-provider";
import { themeLabels } from "@/lib/shop/labels-theme";
import { shopLabels } from "@/lib/shop/labels";
import { mediaUrl } from "@/lib/shop/links";
import type { PublicShop, ShopCard } from "@/lib/shop/types";
import { formatPrice } from "@/lib/storefront/price";
import { cn } from "@/lib/utils";
import { useSaved } from "./use-saved";

type Basics = Pick<PublicShop, "slug" | "currency" | "language">;

export function SaveButton({ shop, id, language, className }: { shop: string; id: string; language: PublicShop["language"]; className?: string }) {
  const { ids, toggle } = useSaved(shop);
  const on = !!ids?.includes(id), t = themeLabels[language];
  return <button type="button" aria-pressed={on} aria-label={on ? t.unsave : t.save} onClick={() => toggle(id)} className={cn("t-round", className)}><Heart className={cn("size-5", on && "fill-current")} /></button>;
}

/** A product without options goes straight into the cart; one with options opens its page, where the buyer chooses. */
function PlusButton({ shop, product: p, onDone }: { shop: Basics; product: ShopCard; onDone: (text: string) => void }) {
  const cart = useCart(), t = themeLabels[shop.language];
  const look = "grid size-11 shrink-0 place-items-center rounded-full bg-(image:--t-button) text-[var(--t-on-button)]";
  if (p.soldOut) return null;
  return p.options ? <Link href={`/s/${shop.slug}/products/${p.slug}`} prefetch={false} aria-label={t.choose(p.name)} className={look}><Plus className="size-5" /></Link>
    : <button type="button" aria-label={t.add(p.name)} onClick={() => onDone(cart.add(p.id, 1) ? t.added : t.full)} className={look}><Plus className="size-5" /></button>;
}

export function Cards({ shop, products, eager = 0 }: { shop: Basics; products: ShopCard[]; /** Photos on screen at once, loaded first. */ eager?: number }) {
  const t = themeLabels[shop.language], s = shopLabels[shop.language];
  const [done, setDone] = React.useState("");
  React.useEffect(() => { if (!done) return; const timer = setTimeout(() => setDone(""), 5000); return () => clearTimeout(timer); }, [done]);
  return (
    <>
      {/* On a computer a short row is centred with larger cards, and a last row that is not full is centred too. */}
      <ul data-count={products.length} className={cn("grid grid-cols-2 gap-3 @2xl:flex @2xl:flex-wrap @2xl:justify-center @4xl:gap-5", products.length <= 2 ? "@2xl:[--n:2] @2xl:mx-auto @2xl:max-w-3xl" : products.length === 3 ? "@2xl:[--n:3]" : "@2xl:[--n:3] @4xl:[--n:4]")}>
        {products.map((p, i) => (
          <li key={p.id} className="t-card relative flex flex-col overflow-hidden @2xl:w-[calc((100%-(var(--n)-1)*0.75rem)/var(--n)-0.5px)] @4xl:w-[calc((100%-(var(--n)-1)*1.25rem)/var(--n)-0.5px)]">
            <Link href={`/s/${shop.slug}/products/${p.slug}`} prefetch={false} className="flex flex-1 flex-col after:absolute after:inset-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.image ? <img src={mediaUrl(p.image)} alt="" width={480} height={480} loading={i < eager ? "eager" : "lazy"} className={cn("aspect-square w-full object-cover", p.fade && "[mask-image:linear-gradient(#000_92%,transparent)]", p.soldOut && "opacity-50")} /> : <span className="block aspect-square" />}
              <span className="line-clamp-2 block px-3.5 pt-2 font-semibold leading-snug">{p.name}</span>
            </Link>
            <div className="flex min-h-14 items-center justify-between gap-2 pb-2 pl-3.5 pr-2">
              <span className="text-sm @2xl:text-base">{p.soldOut ? <strong className="font-semibold">{t.soldOut}</strong> : <>{p.options && <span className="text-xs">{s.from} </span>}<span className="whitespace-nowrap">{formatPrice(p.price, shop.currency, shop.language)}</span></>}</span>
              <span className="relative z-10"><PlusButton shop={shop} product={p} onDone={setDone} /></span>
            </div>
          </li>
        ))}
      </ul>
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-28 z-30 flex justify-center px-4">
        {done && <p className="pointer-events-auto flex items-center gap-4 rounded-full bg-[var(--ink)] py-1 pl-5 pr-5 text-sm font-medium text-white">{done} <Link href={`/s/${shop.slug}/cart`} prefetch={false} className="t-link flex min-h-11 items-center">{s.viewCart}</Link></p>}
      </div>
    </>
  );
}
