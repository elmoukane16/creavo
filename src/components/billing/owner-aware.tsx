"use client";

import { useT } from "@/lib/i18n/use-t";
import { useAccount } from "@/components/providers/account-provider";

/** Payment and upgrade prompts make no sense for an account that cannot run out. */
export function HideForOwner({ children }: { children: React.ReactNode }) {
  return useAccount()?.isOwner ? null : <>{children}</>;
}

/** The real balance, or ∞ for the owner. */
export function BalanceSummary() {
  const tr = useT();
  const account = useAccount();
  if (account?.isOwner) {
    return (
      <>
        <p className="text-4xl font-semibold tracking-tight">{tr("∞ Unlimited Credits")}</p>
        <p className="mt-2 text-xs text-muted">{tr("Owner account. Nothing is deducted. AI providers still apply their own limits and charges.")}</p>
      </>
    );
  }
  if (!account) return <p className="text-4xl font-semibold tracking-tight text-muted">—</p>;
  return <p className="text-4xl font-semibold tracking-tight">{account.balance ?? 0} <span className="text-base font-normal text-muted">{tr("credits")}</span></p>;
}
