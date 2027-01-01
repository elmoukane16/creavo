"use client";

import { usePathname } from "next/navigation";
import * as React from "react";
import { Menu, Search, X } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { findNavItem, headerTitles } from "@/config/nav";
import { useUser } from "@/components/providers/user-provider";
import { Button } from "@/components/ui/button";
import { crmLabels } from "@/lib/crm/labels";
import { useLanguage } from "@/lib/language";
import { GlobalSearch } from "./global-search";
import { NotificationsMenu } from "./notifications-menu";
import { ProfileMenu } from "./profile-menu";

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const tr = useT();
  const pathname = usePathname();
  const user = useUser();
  const language = useLanguage();
  const label = pathname.startsWith("/customers") ? crmLabels[language].title : tr(findNavItem(pathname)?.label ?? "STORAVID");
  const [searching, setSearching] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-1.5 border-b border-line bg-paper/95 px-4 backdrop-blur sm:gap-3 sm:px-6 lg:px-8">
      <Button variant="ghost" size="icon" className="-ml-2 shrink-0 lg:hidden" onClick={onMenuClick} aria-label={tr("Open navigation")}>
        <Menu className="size-5" />
      </Button>

      {/* Every other screen has its own heading in the page, so here its name only shows where you are. */}
      <div className="min-w-0 flex-1">
        {pathname in headerTitles ? (
          <>
            <h1 className="truncate text-lg font-semibold leading-tight tracking-tight sm:text-xl sm:leading-tight">{label}</h1>
            <p className="truncate text-xs text-muted sm:text-[13px]">{tr(headerTitles[pathname]) || (user.firstName ? tr("Welcome back, {firstName}", { firstName: user.firstName }) : "\u00a0")}</p>
          </>
        ) : <p className="truncate text-sm font-medium">{label}</p>}
      </div>

      <div className="hidden w-64 shrink-0 md:block xl:w-80"><GlobalSearch /></div>
      <Button variant="ghost" size="icon" className="shrink-0 md:hidden" onClick={() => setSearching((s) => !s)} aria-label={searching ? tr("Close search") : tr("Open search")} aria-expanded={searching}>
        {searching ? <X className="size-[18px]" /> : <Search className="size-[18px]" />}
      </Button>
      <NotificationsMenu />
      <ProfileMenu />

      {searching && (
        <div className="absolute inset-x-0 top-full border-b border-line bg-paper p-3 md:hidden">
          <GlobalSearch autoFocus onNavigate={() => setSearching(false)} />
        </div>
      )}
    </header>
  );
}
