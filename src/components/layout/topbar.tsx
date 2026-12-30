"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { Menu, Search, Sparkles, X } from "lucide-react";
import { findNavItem } from "@/config/nav";
import { useAccount } from "@/components/providers/account-provider";
import { formatNumber } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "./global-search";
import { NotificationsMenu } from "./notifications-menu";
import { ProfileMenu } from "./profile-menu";

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const current = findNavItem(pathname);
  const account = useAccount();
  const [searching, setSearching] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
      <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" onClick={onMenuClick} aria-label="Open navigation">
        <Menu className="size-5" />
      </Button>

      <p className="truncate text-sm font-medium lg:hidden">{current?.label ?? "STORAVID"}</p>

      <div className="hidden w-full max-w-md md:block"><GlobalSearch /></div>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <Link href="/billing" className="hidden items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm font-medium transition-colors hover:bg-cream sm:flex">
          <Sparkles className="size-3.5 text-accent" />
          {account?.isOwner ? "\u221e Unlimited Credits" : account ? `${formatNumber(account.balance ?? 0)} credits` : "Credits"}
        </Link>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setSearching((s) => !s)} aria-label={searching ? "Close search" : "Open search"} aria-expanded={searching}>
          {searching ? <X className="size-[18px]" /> : <Search className="size-[18px]" />}
        </Button>
        <NotificationsMenu />
        <ProfileMenu />
      </div>

      {searching && (
        <div className="absolute inset-x-0 top-full border-b border-line bg-white p-3 md:hidden">
          <GlobalSearch autoFocus onNavigate={() => setSearching(false)} />
        </div>
      )}
    </header>
  );
}