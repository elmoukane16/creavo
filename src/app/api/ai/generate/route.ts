import { NextResponse } from "next/server";
import { getProvider } from "@/lib/ai/registry";
import { generationKinds, type GenerationRequest } from "@/lib/ai/types";
import { guardedAi } from "@/lib/server/ai-guard";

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

  const provider = getProvider(body.kind);
  if (!provider) {
    return NextResponse.json({ error: "not_configured" }, { status: 501 });
  }

  const kind = body.kind;
  const input = body.input as Record<string, string>;
  return guardedAi({
    feature: kind,
    seconds: Number(input.durationSec ?? input.duration),
    provider: kind,
    run: () => provider.generate({ kind, input }),
    describe: (job) => ({ externalId: job.id }),
    respond: (job, charged) => ({ ...job, creditsUsed: charged }),
  });
}
