import { NextResponse } from "next/server";
import { DAILY_LIMITS, isOwner } from "@/lib/server/entitlements";
import { writer, writerOpen } from "@/lib/server/landing-writer";
import { getSession } from "@/lib/server/session";
import { stockReady } from "@/lib/server/stock-photos";
import { creditStore, supabaseConfig } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/** Whether the AI can write a page now, and how many this merchant has left today. Never a key. */
export async function GET(req: Request) {
  const config = supabaseConfig(), session = config && await getSession();
  if (!config || !session) return NextResponse.json({ error: "sign_in_required" }, { status: 401 });
  const country = new URL(req.url).searchParams.get("country") ?? "", limit = DAILY_LIMITS["landing-writing"]!;
  const used = await creditStore(config).usedToday(session.userId, "landing-writing").catch(() => limit);
  return NextResponse.json({ ready: !!writer().key(), open: writerOpen(country), service: writer().name, photos: stockReady(), limit, left: isOwner(session.userId, process.env.OWNER_USER_ID) ? null : Math.max(0, limit - used) });
}
