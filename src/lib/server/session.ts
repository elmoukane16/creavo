/** The signed-in user, confirmed with Supabase. Route handlers and server components. */
import { serverClient } from "@/lib/supabase/server";
import type { Session } from "./entitlements.ts";

export async function getSession(): Promise<Session | null> {
  const supabase = await serverClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { userId: user.id, email: user.email ?? "" } : null;
}
