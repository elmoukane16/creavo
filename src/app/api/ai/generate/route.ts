import { NextResponse } from "next/server";
import { getProvider } from "@/lib/ai/registry";
import { generationKinds, type GenerationRequest } from "@/lib/ai/types";

export async function POST(req: Request) {
  let body: Partial<GenerationRequest>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (!body.kind || !generationKinds.includes(body.kind) || typeof body.input !== "object" || body.input === null) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  // TODO(auth): verify the Supabase session and check/deduct credits before generating.
  const provider = getProvider(body.kind);
  if (!provider) {
    return NextResponse.json({ error: "not_configured" }, { status: 501 });
  }

  const job = await provider.generate({ kind: body.kind, input: body.input as Record<string, string> });
  return NextResponse.json(job);
}