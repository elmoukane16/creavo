import { NextResponse } from "next/server";
import { getVideoProvider } from "@/lib/ugc/registry";
import type { VideoJobRequest } from "@/lib/ugc/provider";
import { guardedAi } from "@/lib/server/ai-guard";

export async function POST(req: Request) {
  let body: Partial<VideoJobRequest>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  if (!body.projectId || !body.creatorId || !body.script?.trim() || !body.voice?.id || !body.product?.name) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const provider = getVideoProvider();
  if (!provider) return NextResponse.json({ error: "not_configured" }, { status: 501 });

  return guardedAi({
    feature: "ugc-video",
    seconds: body.durationSec,
    unitCredits: provider.pricing()?.creditsPerSecond,
    provider: provider.id,
    run: () => provider.createJob(body as VideoJobRequest),
    describe: (job) => ({ externalId: job.externalId }),
    respond: (job) => ({ provider: provider.id, ...job }),
  });
}
