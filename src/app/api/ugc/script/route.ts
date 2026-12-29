import { NextResponse } from "next/server";
import { getScriptProvider } from "@/lib/ugc/registry";
import { SCRIPT_RULES, type ScriptRequest } from "@/lib/ugc/provider";

export async function POST(req: Request) {
  let body: Partial<ScriptRequest>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  if (!body.product?.name || !body.videoType || !body.language) return NextResponse.json({ error: "invalid_request" }, { status: 400 });

  // TODO(auth): verify the session and deduct credits.
  const provider = getScriptProvider();
  if (!provider) return NextResponse.json({ error: "not_configured" }, { status: 501 });

  try {
    // Rules are always enforced server-side, whatever the client sent.
    const alternatives = await provider.generate({ ...(body as ScriptRequest), rules: SCRIPT_RULES, alternatives: 3 });
    return NextResponse.json({ alternatives });
  } catch {
    return NextResponse.json({ error: "provider_error" }, { status: 502 });
  }
}