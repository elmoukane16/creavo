import { NextResponse } from "next/server";
import { getVideoProvider } from "@/lib/ugc/registry";
import type { ProviderCapabilities } from "@/lib/ugc/types";

export async function GET() {
  const provider = getVideoProvider();
  const body: ProviderCapabilities = { configured: Boolean(provider), pricing: provider?.pricing() ?? null };
  return NextResponse.json(body);
}