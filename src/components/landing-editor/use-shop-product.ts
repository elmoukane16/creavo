"use client";

import * as React from "react";
import { listStores } from "@/lib/commerce/repository";
import type { OwnReview } from "@/lib/landing/repository";
import type { Guarantee } from "@/lib/landing/words";
import type { LandingPage } from "@/lib/storefront/types";
import { previewProduct, type PublicLanding } from "@/lib/landing/blocks";
import { productRepository, type Product } from "@/lib/products";
import type { Variant } from "@/lib/products/variants";
import { allVariants } from "@/lib/products/variants-repository";
import { entryPrice, hiddenReason, type ShopEntry, type Storefront } from "@/lib/shop/builder";
import { getStorefront, listEntries } from "@/lib/shop/repository";
import type { Store } from "@/lib/commerce/types";

export type ShopProductState = ReturnType<typeof useShopProduct>;
/** The page as a buyer would see it now, saved or not. */
export function pageAsSeen(page: LandingPage, { product, store, shop, view }: ShopProductState, more: { guarantee?: Guarantee; reviews?: OwnReview[] } = {}): PublicLanding | null {
  if (!product || !view) return null;
  const reviews = more.reviews ?? [], shown = reviews.filter((r) => !r.hidden);
  return { slug: page.slug, template: page.template || "routine", style: page.style ?? "pousse", language: page.language, title: page.title, shareTitle: "", sharePhoto: "", voice: page.voice ?? {}, palette: page.palette ?? {}, cutouts: page.cutouts ?? {}, blocks: page.blocks ?? [], photos: view.photos, product: view.product,
    reviews: { rating: reviews.length >= 5 ? { average: Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10, count: reviews.length } : null, list: shown.slice(0, 8).map((r) => ({ id: r.id, rating: r.rating, body: r.body, name: r.firstName, city: r.city, delivered: r.source === "link" })) },
    shop: { slug: shop?.slug ?? "preview", name: store?.name ?? "", currency: store?.currency ?? product.currency, country: store?.country, language: page.language, tagline: "", about: "", accent: "#000000", layout: "classic", sections: [], logoPath: "", coverPath: "", phone: shop?.phone ?? "", whatsapp: shop?.whatsapp ?? "", deliveryNote: shop?.deliveryNote ?? "", returnsNote: shop?.returnsNote ?? "", deliveryFee: shop?.deliveryFee, guarantee: more.guarantee ?? shop?.guarantee ?? { cod: true }, categories: [] } };
}

/** The product as the chosen store sells it, for the editor's preview. */
export function useShopProduct(productId: string, storeId: string | null) {
  const [base, setBase] = React.useState<{ product: Product | null; variants: Variant[]; stores: Store[] } | null>(null);
  const [front, setFront] = React.useState<{ storeId: string; shop: Storefront | null; entry: ShopEntry | null } | null>(null);
  const [error, setError] = React.useState("");
  const fail = (e: Error) => setError(e.message);
  React.useEffect(() => {
    Promise.all([productRepository.list(), allVariants(), listStores()]).then(([products, variants, stores]) => setBase({ product: products.find((p) => p.id === productId) ?? null, variants: variants.get(productId) ?? [], stores }), fail);
  }, [productId]);
  React.useEffect(() => {
    if (!storeId) return setFront(null);
    let open = true;
    Promise.all([getStorefront(storeId), listEntries({ storeId, productId })]).then(([shop, entries]) => { if (open) setFront({ storeId, shop, entry: entries[0] ?? null }); }, fail);
    return () => { open = false; };
  }, [storeId, productId]);

  const store = base?.stores.find((s) => s.id === storeId) ?? null;
  const shop = front?.shop ?? null, entry = front?.entry ?? null;
  const currency = store?.currency ?? base?.product?.currency ?? "";
  const price = base?.product && (entry ? entryPrice(base.product, entry, currency) : base.product.currency === currency ? base.product.price : null);
  const view = base?.product ? {
    product: previewProduct(base.product, base.variants, price ?? base.product.price, entry?.pricing ?? {}, currency, !!entry?.soldOut),
    photos: Object.fromEntries(base.product.images.map((i) => { const m = entry?.media.find((x) => x.id === i.id); return [i.id, { s: i.url, l: i.url, edge: m?.edge, fade: m?.fade }]; })) as PublicLanding["photos"],
  } : null;
  return {
    error, loading: !base || (!!storeId && front?.storeId !== storeId), product: base?.product ?? null, stores: base?.stores ?? [], store, shop, entry, view, price: price ?? null,
    onSale: !!(base?.product && entry && store && !hiddenReason(base.product, entry, currency)),
  };
}
