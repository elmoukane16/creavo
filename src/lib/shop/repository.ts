import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { fromRow, toRow } from "@/lib/supabase/rows";
import type { ShopEntry, Storefront } from "./builder";

/** The merchant's own shops. Row Level Security limits every query to the signed-in user. */
function db() {
  if (!supabaseEnabled) throw new Error("Accounts are not set up, so nothing can be saved.");
  return browserClient();
}

const COLUMNS = "store_id,slug,status,published_at,language,tagline,about,accent,layout,sections,logo_path,cover_path,phone,whatsapp,delivery_note,returns_note,theme,slides,delivery_fee,guarantee";
const ENTRY = "store_id,product_id,visible,featured,sold_out,position,media,price,price_currency,pricing";

export async function listStorefronts(): Promise<Storefront[]> {
  if (!supabaseEnabled) return [];
  const { data, error } = await db().from("storefronts").select(COLUMNS);
  if (error) throw new Error("Could not load your shops.");
  return data.map((r) => fromRow<Storefront>(r));
}

export async function getStorefront(storeId: string): Promise<Storefront | null> {
  const { data, error } = await db().from("storefronts").select(COLUMNS).eq("store_id", storeId).maybeSingle();
  if (error) throw new Error("Could not load the shop.");
  return data ? fromRow<Storefront>(data) : null;
}

const REFUSED: Record<string, string> = {
  contact_required: "Add a phone or WhatsApp number before publishing.",
  delivery_required: "Add delivery information before publishing.",
  returns_required: "Add returns information before publishing.",
  product_required: "Add at least one product buyers can see before publishing.",
};

export async function saveStorefront(shop: Storefront) {
  const { error } = await db().from("storefronts").upsert(toRow(shop), { onConflict: "store_id" });
  if (!error) return;
  if (error.code === "23505") throw new Error("That shop address is already taken. Choose another.");
  throw new Error(REFUSED[error.message] ?? "Could not save the shop. Check the address, numbers and text lengths.");
}

export async function listEntries(by: { storeId?: string; productId?: string }): Promise<ShopEntry[]> {
  let query = db().from("store_products").select(ENTRY);
  if (by.storeId) query = query.eq("store_id", by.storeId);
  if (by.productId) query = query.eq("product_id", by.productId);
  const { data, error } = await query.order("position").order("created_at");
  if (error) throw new Error("Could not load the shop's products.");
  return data.map((r) => fromRow<ShopEntry>(r));
}

/** Inserts or updates. The same product is never listed twice in one shop. */
export async function saveEntries(entries: ShopEntry[]) {
  if (!entries.length) return;
  const { error } = await db().from("store_products").upsert(entries.map(toRow), { onConflict: "store_id,product_id" });
  if (error) throw new Error("Could not save the shop's products.");
}

export async function removeEntry(storeId: string, productId: string) {
  const { error } = await db().from("store_products").delete().eq("store_id", storeId).eq("product_id", productId);
  if (error) throw new Error("Could not remove the product from the shop.");
}

/** How each offer does. One row per currency, so two are never added together. Only the merchant's own shops answer. */
export interface OfferStat { productId: string; kind: "quantity" | "addon" | "also" | "after"; shown: number; accepted: number; revenue: number; currency: string | null }
export async function offerStats(storeId: string): Promise<OfferStat[]> {
  const { data, error } = await db().rpc("offer_stats", { p_store: storeId });
  // Numbers to look at: without them the prices can still be set.
  return error ? [] : (data as OfferStat[]).map((s) => ({ ...s, revenue: Number(s.revenue) }));
}
