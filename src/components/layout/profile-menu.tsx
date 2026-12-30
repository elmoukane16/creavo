"use client";

import { disablePush } from "@/lib/push/client";
import Link from "next/link";
import { CreditCard, LogIn, LogOut, Settings } from "lucide-react";
import { Dropdown } from "@/components/ui/dropdown";
import { Avatar } from "@/components/shared/avatar";
import { useUser } from "@/components/providers/user-provider";
import { useAccount } from "@/components/providers/account-provider";

const itemClass = "flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm transition-colors hover:bg-cream/60";

export function ProfileMenu() {
  const user = useUser();
  const account = useAccount();
  const name = user.fullName;
  const email = user.email;

  async function signOut() {
    // A signed-out device must stop receiving this account's orders.
    await disablePush().catch(() => {});
    await fetch("/api/auth/sign-out", { method: "POST" });
    window.location.assign("/sign-in");
  }
  return (
    <Dropdown label="Account menu" triggerClassName="rounded-full pointer-coarse:grid pointer-coarse:size-11 pointer-coarse:place-items-center" panelClassName="w-64" trigger={<Avatar name={name} />}>
      {(close) => (
        <>
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-semibold">{name}</p>
            <p className="truncate text-xs text-muted">{email}</p>
          </div>
          <div className="py-1">
            <Link href="/settings" role="menuitem" onClick={close} className={itemClass}><Settings className="size-4 text-muted" /> Settings</Link>
            <Link href="/billing" role="menuitem" onClick={close} className={itemClass}><CreditCard className="size-4 text-muted" /> Billing & credits</Link>
          </div>
          <div className="border-t border-line py-1">
            {account?.signedIn ? (
              <button role="menuitem" onClick={signOut} className={itemClass}><LogOut className="size-4 text-muted" /> Sign out</button>
            ) : account?.configured ? (
              <Link href="/sign-in" role="menuitem" onClick={close} className={itemClass}><LogIn className="size-4 text-muted" /> Sign in</Link>
            ) : (
              <button role="menuitem" disabled title="Accounts are not set up yet" className={`${itemClass} cursor-not-allowed text-muted hover:bg-transparent`}>
                <LogIn className="size-4" /> Sign in
              </button>
            )}
          </div>
        </>
      )}
    </Dropdown>
  );
}