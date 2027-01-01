import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cookieOptions, supabaseEnabled, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

const PUBLIC = ["/sign-in", "/sign-up", "/forgot-password", "/privacy", "/terms", "/auth/", "/p/", "/s/"];
const SIGNED_OUT_ONLY = ["/sign-in", "/sign-up", "/forgot-password"];

/** Refreshes the session and keeps the dashboard private once Supabase is configured. */
export async function proxy(request: NextRequest) {
  if (!supabaseEnabled) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // getClaims() checks the token's signature and its end time with Supabase's public key, so an edited, forged or expired
  // cookie is refused. It does so here, without asking Supabase on every page, and renews an ended session like before.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const path = request.nextUrl.pathname;
  const redirect = (to: string) => {
    const next = NextResponse.redirect(new URL(to, request.url));
    response.cookies.getAll().forEach((c) => next.cookies.set(c));
    return next;
  };
  // The wanted page is carried along, so a notification still opens its order after signing in.
  const wanted = path === "/" ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
  if (!user && !PUBLIC.some((p) => path.startsWith(p))) return redirect(`/sign-in${wanted}`);
  if (user && SIGNED_OUT_ONLY.includes(path)) return redirect("/");
  return response;
}

export const config = {
  // API routes check the session themselves and answer with a status code instead of a redirect.
  matcher: ["/((?!_next/static|_next/image|api/|sw.js|manifest.webmanifest|icon|apple-icon|apple-splash|opengraph-image|favicon.ico).*)"],
};
