import { NextResponse } from "next/server";
import { clearTokens } from "@/lib/server/session";

export async function POST() {
  await clearTokens();
  return NextResponse.json({ ok: true });
}
