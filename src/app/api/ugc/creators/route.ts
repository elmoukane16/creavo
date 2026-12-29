import { NextResponse } from "next/server";
import { demoCreators } from "@/lib/ugc/creators";
import { getVideoProvider } from "@/lib/ugc/registry";

/** Creator catalog: the provider's licensed avatars when connected, otherwise the labelled demo set. */
export async function GET() {
  const provider = getVideoProvider();
  if (provider?.listCreators) {
    try {
      return NextResponse.json({ source: "provider", creators: await provider.listCreators() });
    } catch { /* fall back to demo */ }
  }
  return NextResponse.json({ source: "demo", creators: demoCreators });
}