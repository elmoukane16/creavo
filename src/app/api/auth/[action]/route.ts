import { NextResponse } from "next/server";
import { passwordChangeMessage } from "@/lib/auth-errors";
import { supabaseEnabled } from "@/lib/supabase/env";
import { serverClient } from "@/lib/supabase/server";

const fail = (status: number, message: string) => NextResponse.json({ message }, { status });
const MIN_PASSWORD = 8;

/** Logs why Supabase could not send, without the address or any credential, and words it for the user. */
function emailProblem(action: string, error: { code?: string; status?: number; message: string }) {
  const sending = error.code === "over_email_send_rate_limit" || error.code === "email_address_not_authorized" || /sending .*email/i.test(error.message);
  console.error(`[auth-email] ${action} failed: code=${error.code ?? "none"} status=${error.status ?? "none"}`);
  if (sending) return fail(503, "We could not send the email just now. Please try again later.");
  if (error.status === 429) return fail(429, "Too many attempts. Please wait and try again.");
  return null;
}

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (!supabaseEnabled) return fail(503, "Accounts are not set up yet.");

  // Only accept requests sent by our own pages.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail(403, "Request not allowed.");

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = (key: string) => (typeof body[key] === "string" ? (body[key] as string) : "");
  const email = text("email").trim();
  const password = text("password");
  const site = process.env.URL ?? new URL(req.url).origin;
  const supabase = await serverClient();

  switch (action) {
    case "sign-in": {
      if (!email || !password) return fail(400, "Enter your email and password.");
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) return NextResponse.json({ ok: true });
      return fail(401, error.code === "email_not_confirmed" ? "Confirm your email first. Check your inbox." : "Email or password is incorrect.");
    }
    case "sign-up": {
      if (!email || password.length < MIN_PASSWORD) return fail(400, `Enter your email and a password of at least ${MIN_PASSWORD} characters.`);
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${site}/auth/callback`, data: { full_name: text("name").trim().slice(0, 100) } },
      });
      if (error) return emailProblem(action, error) ?? fail(400, "Could not create the account.");
      // Without a session, Supabase is waiting for the email to be confirmed.
      return NextResponse.json({ ok: true, confirmEmail: !data.session });
    }
    case "forgot-password": {
      if (!email) return fail(400, "Enter your email.");
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${site}/auth/callback?next=/reset-password` });
      // Rate limits are reported; other failures are only logged, so the answer never reveals
      // whether an address has an account.
      if (error && emailProblem(action, error)?.status === 429) return fail(429, "Too many attempts. Please wait and try again.");
      return NextResponse.json({ ok: true });
    }
    case "reset-password": {
      if (password.length < MIN_PASSWORD) return fail(400, `Use at least ${MIN_PASSWORD} characters.`);
      const { error } = await supabase.auth.updateUser({ password });
      return error ? fail(400, passwordChangeMessage(error.code)) : NextResponse.json({ ok: true });
    }
    case "sign-out": {
      await supabase.auth.signOut();
      return NextResponse.json({ ok: true });
    }
    default:
      return fail(404, "Not found.");
  }
}
