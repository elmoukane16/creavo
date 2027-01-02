import { createServerClient } from "@supabase/ssr";
import type { AuthError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { standalone } from "@/lib/recovery";
import { cookieOptions, supabaseEnabled, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

const PUBLIC = ["/sign-in", "/sign-up", "/forgot-password", "/privacy", "/terms", "/auth/", "/p/", "/s/", "/r/"];
/** Shorter than the way out on the phone, which then shows this answer instead of its own guess. */
const SESSION_PATIENCE = 5000;
/** Supabase could not be asked, which says nothing about the session. A refused session has its own errors. */
const noAnswer = (error: AuthError) => /Retryable|Unknown/.test(error.name) || (error.status ?? 0) >= 500;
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
  // When Supabase does not answer, nobody can be told apart: no page is sent, nobody is signed out, and the way out is shown.
  const checked = await Promise.race([
    supabase.auth.getClaims().then(({ data, error }) => (error && noAnswer(error) ? null : { user: data?.claims }), () => null),
    new Promise<null>((done) => setTimeout(() => done(null), SESSION_PATIENCE)),
  ]);
  if (!checked) return new NextResponse(standalone("stuck"), { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  const { user } = checked;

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
  matcher: ["/((?!_next/static|_next/image|api/|sw.js|manifest.webmanifest|icon|apple-icon|apple-splash|opengraph-image|favicon.ico|themes/).*)"],
};
