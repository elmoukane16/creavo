import { NextResponse } from "next/server";
import { isOwner } from "@/lib/server/entitlements";
import { getSession } from "@/lib/server/session";
import { creditBalance, supabaseConfig } from "@/lib/server/supabase";
import type { Account } from "@/lib/account";

export const dynamic = "force-dynamic";

const signedOut = (configured: boolean): Account => ({ configured, signedIn: false, email: null, isOwner: false, balance: null });

export async function GET() {
  const config = supabaseConfig();
  if (!config) return NextResponse.json(signedOut(false));
  try {
    const session = await getSession(config);
    if (!session) return NextResponse.json(signedOut(true));
    const owner = isOwner(session.userId, process.env.OWNER_USER_ID);
    const account: Account = {
      configured: true,
      signedIn: true,
      email: session.email,
      isOwner: owner,
      // Unlimited is an entitlement, not a number: the owner's stored balance is never read or changed.
      balance: owner ? null : await creditBalance(config, session.userId),
    };
    return NextResponse.json(account);
  } catch {
    return NextResponse.json(signedOut(true), { status: 503 });
  }
}
