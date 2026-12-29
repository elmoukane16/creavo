import { NextResponse } from "next/server";
import { getVideoProvider } from "@/lib/ugc/registry";
import type { VideoJobRequest } from "@/lib/ugc/provider";

export async function POST(req: Request) {
  let body: Partial<VideoJobRequest>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }

  if (!body.projectId || !body.creatorId || !body.script?.trim() || !body.voice?.id || !body.product?.name) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  // TODO(auth): verify the Supabase session, confirm the project belongs to the user and that
  // they have enough credits before creating a job. Deduct credits only when the job is accepted.
  const provider = getVideoProvider();
  if (!provider) return NextResponse.json({ error: "not_configured" }, { status: 501 });

  try {
    const job = await provider.createJob(body as VideoJobRequest);
    return NextResponse.json({ provider: provider.id, ...job });
  } catch {
    return NextResponse.json({ error: "provider_error" }, { status: 502 });
  }
}