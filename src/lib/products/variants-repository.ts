import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import type { Variant } from "./variants";

const COLUMNS = "id,product_id,color,size,model,sku,price,available";
interface Row { id: string; product_id: string; color: string; size: string; model: string; sku: string | null; price: number | null; available: boolean }
const toVariant = (r: Row): Variant => ({ id: r.id, color: r.color, size: r.size, model: r.model, sku: r.sku ?? "", price: r.price === null ? null : Number(r.price), available: r.available });
const missing = (code?: string) => code === "42P01" || code === "PGRST205";
const UPDATE = "Variants need a database update before they can be used.";

export async function listVariants(productId: string): Promise<Variant[]> {
  if (!supabaseEnabled) return [];
  const { data, error } = await browserClient().from("product_variants").select(COLUMNS).eq("product_id", productId).order("position").order("id");
  if (error) throw new Error(missing(error.code) ? UPDATE : "Could not load the variants.");
  return (data as Row[]).map(toVariant);
}

/** Every variant by product, for the export. Empty on a database without migration 0016. */
export async function allVariants(): Promise<Map<string, Variant[]>> {
  const found = new Map<string, Variant[]>();
  if (!supabaseEnabled) return found;
  for (let from = 0; ; from += 1000) {
    const { data, error } = await browserClient().from("product_variants").select(COLUMNS).order("product_id").order("position").order("id").range(from, from + 999);
    if (error) { if (missing(error.code)) return found; throw new Error("Could not load the variants."); }
    for (const r of data as Row[]) found.set(r.product_id, [...(found.get(r.product_id) ?? []), toVariant(r)]);
    if (data.length < 1000) return found;
  }
}

/** Saves the list as it is on screen. Variants keep their id, so carts and past orders still point at the right one. */
export async function saveVariants(productId: string, variants: Variant[]) {
  const db = browserClient();
  const existing = await listVariants(productId);
  const gone = existing.filter((e) => !variants.some((v) => v.id === e.id)).map((e) => e.id);
  // Removed ones first: a new variant may take the same colour and size.
  for (const id of gone) {
    const { error } = await db.from("product_variants").delete().eq("id", id);
    if (error) throw new Error("Could not remove a variant. Nothing else was changed.");
  }
  if (!variants.length) return;
  const { error } = await db.from("product_variants").upsert(variants.map((v, position) => ({ id: v.id, product_id: productId, color: v.color, size: v.size, model: v.model, sku: v.sku || null, price: v.price, available: v.available, position })), { onConflict: "id" });
  if (error) throw new Error(missing(error.code) ? UPDATE : error.code === "23505" ? "Two variants have the same colour, size and model." : "Could not save the variants.");
}
