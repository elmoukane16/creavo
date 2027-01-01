import Link from "next/link";
import { shopLabels } from "@/lib/shop/labels";
import { mediaUrl } from "@/lib/shop/links";
import type { PublicShop, ShopCard } from "@/lib/shop/types";
import { discountPercent, formatPrice } from "@/lib/storefront/price";
import { cn } from "@/lib/utils";

export function ProductGrid({ shop, products, eager = 0 }: { shop: PublicShop; products: ShopCard[]; /** Photos on screen at once, loaded first. */ eager?: number }) {
  const t = shopLabels[shop.language];
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-6 @2xl:grid-cols-3 @4xl:grid-cols-4 @4xl:gap-x-5">
      {products.map((p, i) => {
        const discount = discountPercent(p.price, p.compareAtPrice);
        return (
          <li key={p.id}>
            <Link href={`/s/${shop.slug}/products/${p.slug}`} prefetch={false} className="group block">
              <span className={cn("relative block aspect-square overflow-hidden bg-cream", shop.layout === "classic" && "rounded-xl")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.image && <img src={mediaUrl(p.image)} alt="" width={480} height={480} loading={i < eager ? "eager" : "lazy"} className={cn("size-full object-cover transition-transform group-hover:scale-[1.03]", p.soldOut && "opacity-50")} />}
                {p.soldOut ? <span className="absolute left-2 top-2 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white">{t.soldOut}</span>
                  : discount > 0 && <span className="absolute left-2 top-2 rounded-full bg-[var(--shop)] px-2.5 py-1 text-xs font-semibold text-white">−{discount}{shop.language === "fr" ? "\u00a0" : ""}%</span>}
              </span>
              <span className="mt-2 line-clamp-2 block text-sm font-medium group-hover:underline">{p.name}</span>
              <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold">{p.options && <span className="text-xs font-normal text-muted">{t.from} </span>}{formatPrice(p.price, shop.currency, shop.language)}</span>
                {discount > 0 && <s className="text-xs text-muted">{formatPrice(p.compareAtPrice!, shop.currency, shop.language)}</s>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
