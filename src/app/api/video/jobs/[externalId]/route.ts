import { NextResponse } from "next/server";
import { getProductVideoProvider } from "@/lib/video/registry";

export async function GET(_req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  const { externalId } = await params;
  const provider = getProductVideoProvider();
  if (!provider) return NextResponse.json({ error: "not_configured" }, { status: 501 });
  try {
    return NextResponse.json(await provider.getJob(externalId));
  } catch {
    return NextResponse.json({ error: "provider_error" }, { status: 502 });
  }
}