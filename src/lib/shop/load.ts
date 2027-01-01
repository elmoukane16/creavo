/** Server-side reads for buyer pages, always as an anonymous visitor, even when a merchant is signed in. */
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnabled, supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import type { PublicShop, ShopCard, ShopProduct } from "./types";

async function call<T>(name: string, args: object): Promise<T | null> {
  if (!supabaseEnabled) return null;
  const { data, error } = await createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } }).rpc(name, args);
  if (error) throw new Error("Could not load this shop.");
  return data as T | null;
}

export const SHOP_PAGE_SIZE = 24;
export const SORTS = ["featured", "newest", "price_asc", "price_desc"] as const;
export type Sort = (typeof SORTS)[number];

export const loadShop = cache((slug: string) => call<PublicShop>("public_shop", { p_slug: slug }));
/** The database answers null, not an empty list, when no photo record has a file. */
export const loadProduct = cache(async (shop: string, product: string) => {
  const found = await call<Omit<ShopProduct, "images"> & { images: string[] | null }>("public_shop_product", { p_slug: shop, p_product: product });
  return found && { ...found, images: found.images ?? [] };
});
export const loadToken = async (slug: string) => (await call<string>("shop_checkout_token", { p_slug: slug })) ?? "";
export const loadProducts = async (slug: string, q: { category?: string; search?: string; sort?: Sort; page?: number; featured?: boolean; size?: number } = {}) =>
  (await call<{ total: number; products: ShopCard[] }>("public_shop_products", {
    p_slug: slug, p_category: q.category ?? "", p_search: q.search ?? "", p_sort: q.sort ?? "featured", p_page: q.page ?? 1, p_featured: q.featured ?? false, p_size: q.size ?? SHOP_PAGE_SIZE,
  })) ?? { total: 0, products: [] };
