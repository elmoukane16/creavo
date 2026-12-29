import { NextResponse } from "next/server";
import { isOwner } from "@/lib/server/entitlements";
import { getSession } from "@/lib/server/session";
import { supabaseConfig, usageReport } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = supabaseConfig();
  if (!config) return NextResponse.json({ error: "auth_not_configured" }, { status: 503 });
  try {
    const session = await getSession(config);
    if (!session) return NextResponse.json({ error: "sign_in_required" }, { status: 401 });
    if (!isOwner(session.userId, process.env.OWNER_USER_ID)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    return NextResponse.json(await usageReport(config));
  } catch {
    return NextResponse.json({ error: "service_unavailable" }, { status: 503 });
  }
}
