import type { AssetInput, GeneratedAsset } from "./types";

/**
 * Persistence contract for AI-generated assets, keyed by product. Generation tools call `add`
 * when a provider job completes; the product workspace reads `listByProduct`.
 * Supabase version: an `assets` table with product_id FK and RLS on owner_id.
 */
export interface AssetRepository {
  list(): Promise<GeneratedAsset[]>;
  listByProduct(productId: string): Promise<GeneratedAsset[]>;
  /** Adding again with the same `id` replaces the asset instead of repeating it. */
  add(input: AssetInput, id?: string): Promise<GeneratedAsset>;
  remove(id: string): Promise<void>;
}