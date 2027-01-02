"use client";

import * as React from "react";
import { Heart } from "lucide-react";
import { shopLabels } from "@/lib/shop/labels";
import { themeLabels } from "@/lib/shop/labels-theme";
import type { ShopCard } from "@/lib/shop/types";
import { browserClient } from "@/lib/supabase/client";
import { Cards } from "./cards";
import { Nothing } from "./cart-page";
import type { ShopBasics } from "./pieces";
import { useSaved } from "./use-saved";

export function SavedPage({ shop }: { shop: ShopBasics }) {
  const t = themeLabels[shop.language], s = shopLabels[shop.language];
  const { ids } = useSaved(shop.slug);
  const [products, setProducts] = React.useState<ShopCard[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  const key = ids?.join();
  const load = React.useCallback(async () => {
    if (key === undefined) return;
    if (!key) return setProducts([]);
    const { data, error } = await browserClient().rpc("public_shop_cards", { p_slug: shop.slug, p_ids: key.split(",") });
    setFailed(!!error);
    if (!error) setProducts(data as ShopCard[]);
  }, [key, shop.slug]);
  React.useEffect(() => { void load(); }, [load]);
  return (
    <div data-plain className="mx-auto w-full max-w-6xl px-4 pt-5 @3xl:px-8">
      <h1 className="mb-5 text-2xl font-semibold tracking-tight @3xl:text-3xl">{t.saved}</h1>
      {failed ? <p role="alert">{t.tried} <button type="button" onClick={() => void load()} className="t-link min-h-11">{t.retry}</button></p>
        : !products ? <p role="status">{s.loading}</p>
        : products.length ? <Cards shop={shop} products={products} /> : <Nothing icon={Heart} title={t.noSaved} text={t.noSavedText} href={`/s/${shop.slug}/products`} button={s.shopNow} />}
    </div>
  );
}
