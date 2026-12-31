/** TEST ONLY. Stands in for src/lib/supabase/client.ts: the same Supabase library, signed in as a test user. */
import type { SupabaseClient } from "@supabase/supabase-js";

let current: SupabaseClient;
export const useClient = (client: SupabaseClient) => { current = client; };
export const browserClient = () => current;
