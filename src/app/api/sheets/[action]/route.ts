import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { googleEmail, SheetError } from "@/lib/server/google";
import { pushConfig } from "@/lib/server/push";
import { getSession } from "@/lib/server/session";
import { changeColumns, changeSheet, connectSheet, ownConnection, proveSheet, startProof, syncSheet, testSheet } from "@/lib/server/sheets";
import { supabaseConfig } from "@/lib/server/supabase";
import { readColumns, spreadsheetId, type SheetLanguage } from "@/lib/sheets/format";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
/** English unless the merchant chose French for this Sheet. */
const languageOf = (value: unknown): SheetLanguage => (value === "fr" ? "fr" : "en");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** "info": the address to share a Sheet with. Signed-in merchants only. */
export async function GET(_: Request, { params }: { params: Promise<{ action: string }> }) {
  if ((await params).action !== "info") return fail("not_found", 404);
  try {
    if (!(await getSession())) return fail("sign_in_required", 401);
    return NextResponse.json({ email: googleEmail() });
  } catch { return fail("service_unavailable", 503); }
}

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const config = supabaseConfig();
  if (!config) return fail("service_unavailable", 503);
  try {
    // Called by the database after an order, with the secret only the two of them know.
    if (action === "sync") {
      if (!same(req.headers.get("x-hook-secret") ?? "", (await pushConfig(config)).hookSecret)) return fail("forbidden", 403);
      return NextResponse.json({ done: await syncSheet(config) });
    }
    const session = await getSession();
    if (!session) return fail("sign_in_required", 401);
    const owner = session.userId;
    const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const id = typeof body.id === "string" && UUID.test(body.id) ? body.id : null;

    if (action === "start" || action === "verify" || action === "connect") {
      const sheet = spreadsheetId(String(body.link ?? ""));
      if (!sheet) return fail("bad_link", 400);
      if (action === "start") return NextResponse.json(await startProof(config, owner, sheet));
      if (action === "verify") return NextResponse.json(await proveSheet(config, owner, sheet));
      const storeId = body.storeId == null ? null : String(body.storeId);
      const tabId = Number(body.tabId);
      if ((storeId !== null && !UUID.test(storeId)) || !Number.isSafeInteger(tabId) || (body.id != null && !id)) return fail("not_found", 400);
      const columns = readColumns(body.columns);
      if (!columns) return fail("columns_wrong", 400);
      return NextResponse.json({ id: await connectSheet(config, owner, { id, storeId, sheet, tabId, columns, language: languageOf(body.language) }) });
    }
    if (!id) return fail("not_found", 400);
    if (action === "test") {
      await testSheet(config, owner, await ownConnection(config, owner, id));
      await syncSheet(config, id);
      return NextResponse.json({});
    }
    if (action === "columns") {
      const columns = readColumns(body.columns);
      if (!columns) return fail("columns_wrong", 400);
      const { count } = await changeColumns(config, owner, id, columns, body.how === "update" ? "update" : "tab", languageOf(body.language));
      await syncSheet(config, id);
      return NextResponse.json({ count });
    }
    if (["pause", "resume", "retry", "backfill", "disconnect"].includes(action)) {
      const { count } = await changeSheet(config, owner, id, action);
      const done = action === "pause" || action === "disconnect" ? null : await syncSheet(config, id);
      return done?.error ? fail(done.error, 409) : NextResponse.json({ count });
    }
    return fail("not_found", 404);
  } catch (e) {
    return e instanceof SheetError ? fail(e.code, 409) : fail("service_unavailable", 503);
  }
}
