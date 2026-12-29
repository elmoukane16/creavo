"use client";

import { useAccount } from "@/components/providers/account-provider";

/** Payment and upgrade prompts make no sense for an account that cannot run out. */
export function HideForOwner({ children }: { children: React.ReactNode }) {
  return useAccount()?.isOwner ? null : <>{children}</>;
}

/** Shows the real balance when signed in, ∞ for the owner, and the sample figures (children) otherwise. */
export function BalanceSummary({ children }: { children: React.ReactNode }) {
  const account = useAccount();
  if (account?.isOwner) {
    return (
      <>
        <p className="text-4xl font-semibold tracking-tight">&infin; Unlimited Credits</p>
        <p className="mt-2 text-xs text-muted">Owner account. Nothing is deducted. AI providers still apply their own limits and charges.</p>
      </>
    );
  }
  if (account?.signedIn) {
    return <p className="text-4xl font-semibold tracking-tight">{account.balance ?? 0} <span className="text-base font-normal text-muted">credits</span></p>;
  }
  return <>{children}</>;
}
