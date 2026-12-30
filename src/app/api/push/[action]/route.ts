import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { claimOrder, pushConfig, sendToOwner } from "@/lib/server/push";
import { orderMessage } from "@/lib/server/push-delivery";
import { getSession } from "@/lib/server/session";
import { supabaseConfig } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** "key": the public signing key a browser subscribes with. Signed-in merchants only. */
export async function GET(_: Request, { params }: { params: Promise<{ action: string }> }) {
  if ((await params).action !== "key") return fail("not_found", 404);
  const config = supabaseConfig();
  if (!config) return fail("auth_not_configured", 503);
  try {
    if (!(await getSession())) return fail("sign_in_required", 401);
    return NextResponse.json({ publicKey: (await pushConfig(config)).publicKey });
  } catch {
    return fail("service_unavailable", 503);
  }
}

/** "test": to the signed-in merchant's own devices. "notify": called by the database for a new order. */
export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (action !== "test" && action !== "notify") return fail("not_found", 404);
  const config = supabaseConfig();
  if (!config) return fail("auth_not_configured", 503);
  try {
    if (action === "test") {
      const session = await getSession();
      if (!session) return fail("sign_in_required", 401);
      return NextResponse.json(await sendToOwner(config, session.userId, { title: "STORAVID", body: "Test notification. New orders will look like this.", url: "/orders", tag: "test" }));
    }
    const { hookSecret } = await pushConfig(config);
    if (!same(req.headers.get("x-hook-secret") ?? "", hookSecret)) return fail("forbidden", 403);
    const orderId = String(((await req.json().catch(() => null)) as { orderId?: unknown } | null)?.orderId ?? "");
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(orderId)) return fail("invalid_order", 400);
    const order = await claimOrder(config, orderId);
    return NextResponse.json(order ? await sendToOwner(config, order.owner_id, orderMessage(order)) : { sent: 0 });
  } catch {
    return fail("service_unavailable", 503);
  }
}
