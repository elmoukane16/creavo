"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coins, LogOut } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { isHidden } from "@/config/hidden";
import { navGroups, ownerItem, type NavGroup } from "@/config/nav";
import { useAccount } from "@/components/providers/account-provider";
import { useUser } from "@/components/providers/user-provider";
import { Avatar } from "@/components/shared/avatar";
import { useUnreadOrders } from "@/lib/commerce/unread";
import { usePrefetch } from "@/lib/use-prefetch";
import { cn, formatNumber } from "@/lib/utils";
import { signOut } from "./sign-out";

const owner: NavGroup = { label: "Owner", items: [ownerItem] };
// Icons sit at the same place open or closed, so nothing moves sideways while the width changes.
const row = "relative flex min-h-9 w-full items-center gap-3 overflow-hidden whitespace-nowrap rounded-field px-[13px] text-sm font-medium transition-colors pointer-coarse:min-h-11 [&>svg]:size-[18px] [&>svg]:shrink-0";
const idle = "hover:bg-surface/50 hover:text-ink";
/** A gold line at the left marks the open page. */
const current = "bg-surface font-semibold text-ink before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-accent";
const fade = "transition-opacity duration-200 motion-reduce:transition-none";

export function SidebarContent({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const tr = useT();
  const pathname = usePathname();
  const account = useAccount();
  const user = useUser();
  const prefetch = usePrefetch();
  const unread = useUnreadOrders();
  const groups = account?.isOwner && !isHidden(ownerItem.href) ? [...navGroups, owner] : navGroups;
  const credits = account?.isOwner ? tr("Unlimited") : account ? formatNumber(account.balance ?? 0) : "—";
  const count = unread > 99 ? "99+" : unread;
  // Hidden from sight only: screen readers still read the labels of a collapsed menu.
  const label = cn(fade, collapsed && "opacity-0");

  return (
    <div className="flex h-full min-h-0 flex-col border-r border-line bg-menu text-mist">
      <Link href="/" onClick={onNavigate} aria-label={tr("STORAVID home")} className="flex h-16 shrink-0 items-center gap-3 overflow-hidden whitespace-nowrap px-3.5 text-ink">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-(image:--logo-tile) text-sm font-bold text-logo-ink">
          <span>S.</span>
        </span>
        <span className={cn("text-[15px] font-bold tracking-[0.16em] text-ink", label)}>{tr("STORAVID")}</span>
      </Link>

      <nav className={cn("min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden overscroll-contain px-2 py-2 [scrollbar-color:var(--line)_transparent]", collapsed ? "[scrollbar-width:none]" : "[scrollbar-width:thin]")} aria-label={tr("Main")}>
        {groups.map((group) => (
          <div key={group.label ?? "main"}>
            {group.label && (
              // The line takes the heading's place when collapsed, so the icons below never jump.
              <div className="relative flex h-6 items-center px-[13px]">
                <p className={cn("whitespace-nowrap text-xs", label)}>{tr(group.label)}</p>
                <span aria-hidden className={cn("absolute inset-x-3 h-px bg-line", fade, !collapsed && "opacity-0")} />
              </div>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const badge = item.href === "/orders" && unread > 0;
                return (
                  <li key={item.href}>
                    <Link prefetch={prefetch}
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? tr(item.label) : undefined}
                      className={cn(row, active ? current : idle)}
                    >
                      <item.icon aria-hidden />
                      <span className={label}>{tr(item.label)}</span>
                      {badge && (
                        <>
                          <span className={cn("ml-auto rounded-full bg-cream px-2 text-xs leading-5 text-ink tabular-nums", label)}>
                            {count}<span className="sr-only"> {tr("new")}</span>
                          </span>
                          {collapsed && (
                            <span aria-hidden className="absolute left-6 top-1 min-w-4 rounded-full bg-ink px-1 text-center text-[10px] font-semibold leading-4 text-on-accent tabular-nums">{count}</span>
                          )}
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-0.5 border-t border-line px-2 pt-2 pb-2 max-sm:pb-[max(0.5rem,var(--badge-space))]">
        {!isHidden("/billing") && (
          <Link prefetch={prefetch} href="/billing" onClick={onNavigate} title={collapsed ? tr("Credits: {credits}", { credits }) : undefined} className={cn(row, idle)}>
            <Coins aria-hidden />
            <span className={label}>{tr("Credits")}</span>
            <span className={cn("ml-auto font-semibold text-ink tabular-nums", label)}>{credits}</span>
          </Link>
        )}
        <Link prefetch={prefetch} href="/settings" onClick={onNavigate} title={collapsed ? user.fullName : undefined} className="flex min-h-12 items-center gap-3 overflow-hidden whitespace-nowrap rounded-field px-1.5 transition-colors hover:bg-surface/50">
          <Avatar name={user.fullName} className="size-8 shrink-0 bg-cream" />
          <span className={cn("min-w-0 leading-tight", label)}>
            <span className="block truncate text-sm font-medium text-ink">{user.fullName}</span>
            <span className="block truncate text-xs">{account?.isOwner ? tr("Owner") : user.email}</span>
          </span>
        </Link>
        {account?.signedIn && (
          <button type="button" onClick={signOut} title={collapsed ? tr("Sign out") : undefined} className={cn(row, idle)}>
            <LogOut aria-hidden />
            <span className={label}>{tr("Sign out")}</span>
          </button>
        )}
      </div>
    </div>
  );
}
