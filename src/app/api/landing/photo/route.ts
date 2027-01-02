import { getSession } from "@/lib/server/session";
import { stockFile } from "@/lib/server/stock-photos";
import { supabaseConfig } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/** One of the photos just found, passed through this server: the merchant's browser never contacts the library. */
export async function GET(req: Request) {
  const config = supabaseConfig();
  if (!config || !(await getSession())) return new Response(null, { status: 401 });
  const q = new URL(req.url).searchParams;
  const file = await stockFile(config, q.get("q") ?? "", Math.min(5, Math.max(1, Number(q.get("page")) || 1)), q.get("id") ?? "", q.get("size") === "l").catch(() => null);
  return file ? new Response(file.body, { headers: { "Content-Type": file.headers.get("content-type")!, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } }) : new Response(null, { status: 404 });
}
