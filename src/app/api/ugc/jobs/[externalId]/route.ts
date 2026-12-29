import { NextResponse } from "next/server";
import { getVideoProvider } from "@/lib/ugc/registry";
import { guardedJob } from "@/lib/server/ai-guard";

export async function GET(_req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  const { externalId } = await params;
  const provider = getVideoProvider();
  if (!provider) return NextResponse.json({ error: "not_configured" }, { status: 501 });
  return guardedJob(externalId, () => provider.getJob(externalId));
}
