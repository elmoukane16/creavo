import { NextResponse } from "next/server";
import { CONSENT_VERSION } from "@/lib/launch/consent";
import { MAX_REQUEST_CHARS, readAnalysisRequest } from "@/lib/launch/request";
import { guardedAi } from "@/lib/server/ai-guard";
import { analyzeProduct, geminiKey, GEMINI_MODEL } from "@/lib/server/gemini";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_REQUEST_CHARS + 10_000) {
    return NextResponse.json({ error: "invalid_request", message: "The photos are too large." }, { status: 413 });
  }
  const request = readAnalysisRequest(await req.json().catch(() => null));
  if (!request.ok) return NextResponse.json({ error: request.error, message: request.message }, { status: request.status });

  const key = geminiKey();
  if (!key) return NextResponse.json({ error: "not_configured", message: "AI analysis is not connected. Fill in the details by hand." }, { status: 501 });

  return guardedAi({
    feature: "product-analysis",
    provider: GEMINI_MODEL,
    run: () => analyzeProduct(key, request.images, request.context),
    // The usage record doubles as the record of which terms were accepted, by whom and when.
    describe: () => ({ externalId: `consent-${CONSENT_VERSION}`, costUsd: 0 }),
    respond: (profile) => ({ profile }),
  });
}
