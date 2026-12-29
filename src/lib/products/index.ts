import type { ProductRepository } from "./repository";
import { LocalProductRepository } from "./local-repository";

/**
 * Single switch point for persistence. Supabase is not configured in this project, so the
 * browser-local repository is used. To migrate, implement ProductRepository with
 * @supabase/supabase-js and return it here when NEXT_PUBLIC_SUPABASE_URL is set.
 */
export const productRepository: ProductRepository = new LocalProductRepository();

export * from "./types";