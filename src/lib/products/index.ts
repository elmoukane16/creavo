import type { ProductRepository } from "./repository";
import { LocalProductRepository } from "./local-repository";
import { SupabaseProductRepository } from "./supabase-repository";
import { supabaseEnabled } from "@/lib/supabase/env";

/** Supabase when it is configured, otherwise the browser-only demo store. */
export const productRepository: ProductRepository = supabaseEnabled ? new SupabaseProductRepository() : new LocalProductRepository();

export * from "./types";