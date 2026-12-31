import { NextResponse } from "next/server";
import { geminiKey } from "@/lib/server/gemini";

export const dynamic = "force-dynamic";

/** Says only whether AI analysis is connected. The key itself never leaves the server. */
export function GET() {
  return NextResponse.json({ configured: Boolean(geminiKey()) });
}
