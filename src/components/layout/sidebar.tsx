"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navGroups, ownerItem, type NavGroup } from "@/config/nav";
import { useAccount } from "@/components/providers/account-provider";
import { useUnreadOrders } from "@/lib/commerce/unread";
import { cn, formatNumber } from "@/lib/utils";
import { Logo } from "./logo";

const owner: NavGroup = { label: "Owner", items: [ownerItem] };
const row = "flex min-h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium pointer-coarse:min-h-11 [&>svg]:size-[18px] [&>svg]:shrink-0";

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const account = useAccount();
  const unread = useUnreadOrders();
  const groups = account?.isOwner ? [...navGroups, owner] : navGroups;

  return (
    <div className="flex h-full min-h-0 flex-col bg-charcoal text-mist">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Logo tone="dark" />
      </div>

      <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 py-2 [scrollbar-color:var(--color-charcoal-line)_transparent] [scrollbar-width:thin]" aria-label="Main">
        {groups.map((group) => (
          <div key={group.label ?? "main"}>
            {group.label && <p className="px-3 pb-1.5 text-xs">{group.label}</p>}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                if ("planned" in item) {
                  return (
                    <li key={item.label} className={cn(row, "opacity-80")}>
                      <item.icon /> {item.label}
                      <span className="ml-auto rounded-full border border-charcoal-line px-2 text-[11px] leading-5">Soon</span>
                    </li>
                  );
                }
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(row, "transition-colors", active ? "bg-accent font-semibold text-charcoal" : "hover:bg-charcoal-soft hover:text-white")}
                    >
                      <item.icon /> {item.label}
                      {item.href === "/orders" && unread > 0 && (
                        <span className={cn("ml-auto rounded-full px-2 text-xs leading-5 tabular-nums", active ? "bg-charcoal text-white" : "bg-charcoal-soft text-white")}>
                          {unread > 99 ? "99+" : unread}<span className="sr-only"> new</span>
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <Link href="/billing" onClick={onNavigate} className="mx-3 mb-3 flex min-h-11 shrink-0 items-center justify-between border-t border-charcoal-line px-3 pt-3 text-sm transition-colors hover:text-white">
        Credits
        <span className="font-semibold text-white tabular-nums">{account?.isOwner ? "Unlimited" : account ? formatNumber(account.balance ?? 0) : "—"}</span>
      </Link>
    </div>
  );
}
