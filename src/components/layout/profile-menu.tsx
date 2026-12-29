"use client";

import Link from "next/link";
import { CreditCard, LogOut, Settings } from "lucide-react";
import { Dropdown } from "@/components/ui/dropdown";
import { Avatar } from "@/components/shared/avatar";
import { useUser } from "@/components/providers/user-provider";

const itemClass = "flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm transition-colors hover:bg-cream/60";

export function ProfileMenu() {
  const user = useUser();
  return (
    <Dropdown label="Account menu" triggerClassName="rounded-full" panelClassName="w-64" trigger={<Avatar name={user.fullName} />}>
      {(close) => (
        <>
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-semibold">{user.fullName}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <div className="py-1">
            <Link href="/settings" role="menuitem" onClick={close} className={itemClass}><Settings className="size-4 text-muted" /> Settings</Link>
            <Link href="/billing" role="menuitem" onClick={close} className={itemClass}><CreditCard className="size-4 text-muted" /> Billing & credits</Link>
          </div>
          <div className="border-t border-line py-1">
            {/* TODO(auth): call supabase.auth.signOut() once authentication is connected. */}
            <button role="menuitem" disabled title="Authentication is not connected yet" className={`${itemClass} cursor-not-allowed text-muted hover:bg-transparent`}>
              <LogOut className="size-4" /> Sign out
            </button>
          </div>
        </>
      )}
    </Dropdown>
  );
}