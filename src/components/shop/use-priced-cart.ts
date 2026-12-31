"use client";

import * as React from "react";
import { priceCart } from "@/lib/shop/cart";
import type { ShopCard } from "@/lib/shop/types";
import { browserClient } from "@/lib/supabase/client";
import { useCart } from "./cart-provider";

/** The cart with prices read from the shop now. Products no longer on sale are taken out and named. */
export function usePricedCart(slug: string) {
  const cart = useCart();
  const { lines, drop } = cart;
  const [products, setProducts] = React.useState<ShopCard[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [removed, setRemoved] = React.useState<(string | null)[]>([]);
  const names = React.useRef(new Map<string, string>());
  // Asked again only when a product joins or leaves, not for each change of quantity.
  const ids = lines?.map((l) => l.id).sort().join() ?? null;

  /** Asks for current prices and returns them, or null when they could not be read. */
  const refresh = React.useCallback(async (): Promise<ShopCard[] | null> => {
    if (ids === null) return null;
    setFailed(false);
    if (!ids) { setProducts([]); return []; }
    const { data, error } = await browserClient().rpc("public_shop_cart", { p_slug: slug, p_ids: ids.split(",") });
    if (error) { setFailed(true); return null; }
    const found = (data as ShopCard[]).map((p) => ({ ...p, price: Number(p.price) }));
    found.forEach((p) => names.current.set(p.id, p.name));
    setProducts(found);
    return found;
  }, [ids, slug]);
  React.useEffect(() => { void refresh(); }, [refresh]);

  // While a product that just joined is being looked up, the last answer does not cover it yet.
  const answered = React.useRef<string | null>(null);
  React.useEffect(() => { if (products) answered.current = ids; }, [products]); // eslint-disable-line react-hooks/exhaustive-deps
  const priced = React.useMemo(() => (lines && products ? priceCart(lines, products) : null), [lines, products]);

  React.useEffect(() => {
    if (!priced?.gone.length || answered.current !== ids) return;
    setRemoved((r) => [...r, ...priced.gone.map((g) => names.current.get(g.id) ?? null)]);
    drop(priced.gone.map((g) => g.id));
  }, [priced, ids, drop]);

  return { ...cart, priced, failed, removed, refresh };
}
