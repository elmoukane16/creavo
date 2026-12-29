import type { Product, ProductInput } from "./types";

/**
 * Data-access contract for products. Pages and components depend only on this interface,
 * so swapping the local MVP store for Supabase means writing one new class (see
 * supabase/migrations/0001_products.sql) and changing one line in ./index.ts.
 */
export interface ProductRepository {
  readonly mode: "local" | "supabase";
  list(): Promise<Product[]>;
  get(id: string): Promise<Product | null>;
  create(input: ProductInput, ownerId: string): Promise<Product>;
  update(id: string, input: ProductInput): Promise<Product>;
  remove(id: string): Promise<void>;
  /** Insert sample products flagged isDemo. Local mode only. */
  seedDemo(ownerId: string): Promise<void>;
}