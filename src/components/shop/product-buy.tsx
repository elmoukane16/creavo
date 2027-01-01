"use client";

import * as React from "react";
import { variantLabel } from "@/lib/products/variants";
import { shopLabels } from "@/lib/shop/labels";
import type { PublicShop, ShopProduct } from "@/lib/shop/types";
import { discountPercent, formatPrice } from "@/lib/storefront/price";
import { cn } from "@/lib/utils";
import { AddToCart } from "./add-to-cart";

/** Price, choice of variant and the cart button. Each variant goes into the cart under its own id. */
export function ProductBuy({ shop, product: p }: { shop: Pick<PublicShop, "slug" | "currency" | "language">; product: ShopProduct }) {
  const t = shopLabels[shop.language];
  const variants = p.variants ?? [];
  const open = variants.filter((v) => !v.soldOut);
  // Nothing is chosen for the buyer, unless only one is left: a wrong size is a refused delivery.
  const [chosen, setChosen] = React.useState(open.length === 1 ? open[0].id : "");
  const variant = variants.find((v) => v.id === chosen);
  const { price, compareAtPrice } = variant ?? p;
  const discount = discountPercent(price, compareAtPrice);
  const varies = new Set(open.map((v) => v.price)).size > 1;
  return (
    <>
      <p className="mt-3 flex flex-wrap items-baseline gap-3" aria-live="polite">
        <span className="text-3xl font-semibold tracking-tight">{!variant && varies && <span className="text-base font-normal text-muted">{t.from} </span>}{formatPrice(price, shop.currency, shop.language)}</span>
        {discount > 0 && <s className="text-muted">{formatPrice(compareAtPrice!, shop.currency, shop.language)}</s>}
      </p>
      {variants.length > 0 && !p.soldOut && (
        <fieldset className="mt-6">
          <legend className="mb-2 text-sm font-semibold">{t.choose}</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <label key={v.id} className={cn("relative flex min-h-11 items-center rounded-lg border px-4 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2", v.soldOut ? "border-line text-muted line-through" : chosen === v.id ? "border-[var(--shop)] bg-[var(--shop)] text-white" : "cursor-pointer border-line hover:border-ink")}>
                <input type="radio" name="variant" value={v.id} checked={chosen === v.id} disabled={v.soldOut} onChange={() => setChosen(v.id)} className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default" />
                {variantLabel(v)}{v.soldOut && <span className="sr-only">, {t.soldOut}</span>}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {p.soldOut ? <p className="mt-6 rounded-lg bg-cream px-4 py-3 font-semibold">{t.soldOut}</p>
        : <AddToCart key={chosen} id={variants.length ? chosen : p.id} name={variant ? `${p.name} ${variantLabel(variant)}` : p.name} shop={shop.slug} language={shop.language} />}
    </>
  );
}
