import { supabaseEnabled } from "@/lib/supabase/env";
import { LocalUgcRepository } from "./local-repository";
import { SupabaseUgcRepository } from "./supabase-repository";
import type { UgcRepository } from "./repository";

export const ugcRepository: UgcRepository = supabaseEnabled ? new SupabaseUgcRepository() : new LocalUgcRepository();
export * from "./types";