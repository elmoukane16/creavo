import { LocalAssetRepository } from "./local-repository";
import type { AssetRepository } from "./repository";
import { SupabaseAssetRepository } from "./supabase-repository";
import { supabaseEnabled } from "@/lib/supabase/env";

/** Single switch point, mirroring src/lib/products/index.ts. */
export const assetRepository: AssetRepository = supabaseEnabled ? new SupabaseAssetRepository() : new LocalAssetRepository();

export * from "./types";
