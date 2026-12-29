import { NextResponse } from "next/server";
import type { ProductVideoRequest } from "@/lib/video/provider";
import { getProductVideoProvider } from "@/lib/video/registry";

export async function POST(req: Request) {
  let body: Partial<ProductVideoRequest>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  if (!body?.projectId || !body.product?.name || !body.scenes?.length) return NextResponse.json({ error: "invalid_request" }, { status: 400 });

  // TODO(auth): verify the session, project ownership and credit balance before creating a job.
  const provider = getProductVideoProvider();
  if (!provider) return NextResponse.json({ error: "not_configured" }, { status: 501 });
  try {
    return NextResponse.json({ provider: provider.id, ...(await provider.createJob(body as ProductVideoRequest)) });
  } catch {
    return NextResponse.json({ error: "provider_error" }, { status: 502 });
  }
}