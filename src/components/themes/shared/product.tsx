"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { useCart } from "@/components/shop/cart-provider";
import type { PublicShop, ShopProduct } from "@/lib/shop/types";
import { formatPrice } from "@/lib/storefront/price";
import type { Theme } from "@/lib/themes/registry";
import { BarText, QuantityPicker, Trust, usePieces, VariantPicker } from "./pieces";
import { SaveButton } from "./cards";
import { Gallery } from "./strip";
import { forgetPlaced } from "./use-order";

export function ProductPage({ shop, product, tint, look }: { shop: PublicShop; product: ShopProduct; tint: string; look: Theme["look"] }) {
  const place = { shop: shop.slug };
  const p = usePieces(shop, product, place);
  const { t } = p;
  const cart = useCart(), router = useRouter();
  const [error, setError] = React.useState("");
  const photos = product.photos ?? product.images.map((l) => ({ s: l, l }));
  const list = (title: string, items: string[]) => items.length > 0 && <section className="mt-8"><h2 className="mb-3 text-lg font-semibold">{title}</h2><ul className="space-y-2.5">{items.map((b) => <li key={b} className="flex items-start gap-3"><span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-lg bg-white"><Check className="size-4" /></span>{b}</li>)}</ul></section>;
  function order() {
    const own = product.variants?.length ? product.variants.map((v) => v.id) : [product.id];
    if (!cart.put(own, p.lines)) return setError(t.full);
    forgetPlaced(place);
    router.push(`/s/${shop.slug}/checkout`);
  }
  return (
    <article data-plain className="t-tinted" style={{ "--t-tint": tint } as React.CSSProperties}>
      {/* The photo starts under the header: nothing of a tall product can hide the shop's name. */}
      <div className="mx-auto w-full max-w-6xl pt-15 @3xl:grid @3xl:grid-cols-2 @3xl:gap-12 @3xl:px-8 @3xl:pt-24">
        <Gallery thumbs={look.thumbs} photos={photos} name={product.name} language={shop.language} show={p.variant?.photo} className="@3xl:sticky @3xl:top-6 @3xl:self-start" />
        <div className="px-4 pt-4 @3xl:px-0">
          <div className="flex items-start justify-between gap-4"><h1 className="text-balance text-[1.75rem] font-semibold leading-tight tracking-tight @3xl:text-5xl">{product.name}</h1><SaveButton shop={shop.slug} id={product.id} language={shop.language} /></div>
          {look.thumbs && <p className="mt-1 text-2xl font-semibold tracking-tight">{formatPrice(p.price, shop.currency, shop.language)}</p>}
          {product.description && <p className="mt-1.5 line-clamp-2 whitespace-pre-line">{product.description.split("\n")[0]}</p>}
          {product.soldOut ? <p className="t-card mt-6 px-5 py-4 font-semibold">{t.soldOut}</p> : <><VariantPicker p={p} dots={look.dots} /><QuantityPicker p={p} /></>}
          <Trust language={shop.language} />
          {shop.deliveryNote && <p className="mt-5 whitespace-pre-line text-sm">{shop.deliveryNote}</p>}
          {list(t.benefits, product.benefits)}
          {product.description.length > 90 && <section className="mt-8"><h2 className="mb-3 text-lg font-semibold">{t.description}</h2><p className="max-w-prose whitespace-pre-line">{product.description}</p></section>}
          {list(t.features, product.features)}
        </div>
      </div>
      {!product.soldOut && (
        <div className="t-bar mt-8"><div>
          <BarText p={p} />
          <button type="button" disabled={p.soldOut || p.total === null || !p.settled} onClick={order} className="t-btn">{t.order}</button>
        </div></div>
      )}
      {error && <p role="alert" className="px-5 pb-4 text-center font-medium">{error}</p>}
    </article>
  );
}
