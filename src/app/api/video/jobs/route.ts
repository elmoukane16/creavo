import { NextResponse } from "next/server";
import type { ProductVideoRequest } from "@/lib/video/provider";
import { getProductVideoProvider } from "@/lib/video/registry";
import { guardedAi } from "@/lib/server/ai-guard";

export async function POST(req: Request) {
  let body: Partial<ProductVideoRequest>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  if (!body?.projectId || !body.product?.name || !body.scenes?.length) return NextResponse.json({ error: "invalid_request" }, { status: 400 });

  const provider = getProductVideoProvider();
  if (!provider) return NextResponse.json({ error: "not_configured" }, { status: 501 });

  return guardedAi({
    feature: "product-video",
    seconds: body.durationSec,
    provider: provider.id,
    run: () => provider.createJob(body as ProductVideoRequest),
    describe: (job) => ({ externalId: job.externalId }),
    respond: (job) => ({ provider: provider.id, ...job }),
  });
}
