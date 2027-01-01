import { supabaseEnabled } from "@/lib/supabase/env";
import { serverClient } from "@/lib/supabase/server";
import { DEMO_USER, profileOf, type UserProfile } from "./user-profile";

export type { UserProfile } from "./user-profile";

/** The signed-in user, from a token whose signature is checked. Without Supabase the app is a demo with a placeholder profile. */
export async function getCurrentUser(): Promise<UserProfile> {
  if (supabaseEnabled) {
    const { data } = await (await serverClient()).auth.getClaims();
    if (data) return profileOf(data.claims.sub, data.claims.email, data.claims.user_metadata);
  }
  return DEMO_USER;
}
