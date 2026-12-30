import { supabaseEnabled } from "@/lib/supabase/env";
import { serverClient } from "@/lib/supabase/server";

export interface UserProfile {
  id: string;
  fullName: string;
  firstName: string;
  email: string;
  avatarUrl: string | null;
}

/** The signed-in user. Without Supabase the app is a demo and a placeholder profile is returned. */
export async function getCurrentUser(): Promise<UserProfile> {
  if (supabaseEnabled) {
    const { data: { user } } = await (await serverClient()).auth.getUser();
    if (user) {
      const email = user.email ?? "";
      const fullName = String(user.user_metadata?.full_name || email.split("@")[0]);
      return { id: user.id, fullName, firstName: fullName.split(" ")[0], email, avatarUrl: null };
    }
  }
  return { id: "demo-user", fullName: "Demo User", firstName: "Demo", email: "demo@example.com", avatarUrl: null };
}