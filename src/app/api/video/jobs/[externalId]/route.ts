import { NextResponse } from "next/server";
import { getProductVideoProvider } from "@/lib/video/registry";
import { guardedJob } from "@/lib/server/ai-guard";

export async function GET(_req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  const { externalId } = await params;
  const provider = getProductVideoProvider();
  if (!provider) return NextResponse.json({ error: "not_configured" }, { status: 501 });
  return guardedJob(externalId, () => provider.getJob(externalId));
}
