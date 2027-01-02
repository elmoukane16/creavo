import { NextResponse } from "next/server";
import { getSession } from "@/lib/server/session";
import { searchStock } from "@/lib/server/stock-photos";
import { supabaseConfig } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/** Three to six free photos for a search, with their author and source. */
export async function GET(req: Request) {
  const config = supabaseConfig();
  if (!config || !(await getSession())) return NextResponse.json({ error: "sign_in_required" }, { status: 401 });
  const q = new URL(req.url).searchParams, page = Math.min(5, Math.max(1, Number(q.get("page")) || 1));
  const found = await searchStock(config, q.get("q") ?? "", page);
  return NextResponse.json({ photos: found.map(({ id, author, link, source }) => ({ id, author, link, source })) });
}
