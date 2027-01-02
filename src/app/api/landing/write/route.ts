import { NextResponse } from "next/server";
import { CONSENT_VERSION } from "@/lib/launch/consent";
import { readFacts } from "@/lib/landing/writer";
import { guardedAi } from "@/lib/server/ai-guard";
import { writeLanding, writer, writerOpen } from "@/lib/server/landing-writer";

export const maxDuration = 60;

/** One call writes every text of one page. It receives a product, and has no place for a customer or an order. */
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > 1_000_000) return NextResponse.json({ error: "invalid_request" }, { status: 413 });
  const body = (await req.json().catch(() => null)) as { consent?: string; country?: string } | null;
  const read = readFacts(body);
  if (!read) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  if (body?.consent !== CONSENT_VERSION) return NextResponse.json({ error: "consent_required" }, { status: 403 });
  if (!writerOpen(String(body?.country ?? ""))) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  return guardedAi({
    feature: "landing-writing", provider: writer().model, run: () => writeLanding(read.facts, read.photo),
    describe: () => ({ externalId: `consent-${CONSENT_VERSION}`, costUsd: 0 }), respond: (proposal) => ({ proposal }),
  });
}
