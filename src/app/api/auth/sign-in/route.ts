import { NextResponse } from "next/server";
import { saveTokens } from "@/lib/server/session";
import { requestTokens, supabaseConfig } from "@/lib/server/supabase";

export async function POST(req: Request) {
  const config = supabaseConfig();
  if (!config) return NextResponse.json({ error: "auth_not_configured", message: "Sign-in is not set up yet." }, { status: 503 });

  let body: { email?: unknown; password?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  if (typeof body?.email !== "string" || typeof body.password !== "string" || !body.email || !body.password) {
    return NextResponse.json({ error: "invalid_request", message: "Enter your email and password." }, { status: 400 });
  }

  const tokens = await requestTokens(config, { email: body.email, password: body.password }).catch(() => null);
  if (!tokens) return NextResponse.json({ error: "invalid_credentials", message: "Email or password is incorrect." }, { status: 401 });
  await saveTokens(tokens);
  return NextResponse.json({ ok: true });
}
