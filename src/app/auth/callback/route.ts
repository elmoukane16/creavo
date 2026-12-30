import { NextResponse } from "next/server";
import { supabaseEnabled } from "@/lib/supabase/env";
import { serverClient } from "@/lib/supabase/server";

/** Where email confirmation, password reset and Google sign-in links land. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const site = process.env.URL ?? url.origin;
  const code = url.searchParams.get("code");
  const wanted = url.searchParams.get("next") ?? "/";
  // Only paths on this site, so the link cannot send people elsewhere.
  const next = /^\/(?![\/\\])/.test(wanted) ? wanted : "/";

  if (supabaseEnabled && code) {
    const { error } = await (await serverClient()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, site));
  }
  return NextResponse.redirect(new URL("/sign-in?error=link", site));
}
