"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/use-t";
import { findNavItem, phoneTabs } from "@/config/nav";
import { useUnreadOrders } from "@/lib/commerce/unread";
import { useLanguage } from "@/lib/language";
import { usePrefetch } from "@/lib/use-prefetch";
import { cn } from "@/lib/utils";

/** The main pages in reach of the thumb on phones, each with its name under its icon. */
export function TabBar() {
  const tr = useT();
  const prefetch = usePrefetch();
  const current = findNavItem(usePathname())?.href;
  const unread = useUnreadOrders();
  const language = useLanguage();

  return (
    // Only the bar itself takes taps, so the page beside it stays usable. It sits above Netlify's badge.
    <nav data-tab-bar aria-label={tr("Main pages")} className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,var(--badge-space))] z-30 flex justify-center px-2 lg:hidden">
      <ul className="pointer-events-auto flex h-(--tab-bar) items-stretch gap-0.5 rounded-card border border-line bg-menu p-1 shadow-lg shadow-black/50 max-[374px]:gap-0">
        {phoneTabs.map(({ href, tab: names, icon: Icon }) => {
          const active = href === current;
          const count = href === "/orders" ? unread : 0;
          return (
            <li key={href} className="flex">
              <Link prefetch={prefetch}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex min-w-12 flex-col items-center justify-center gap-1 rounded-card px-1.5 text-[11px] leading-none font-medium transition-colors max-[374px]:min-w-11 max-[374px]:px-1 max-[374px]:text-[10px]", active ? "bg-surface text-ink before:absolute before:inset-x-3 before:top-0 before:h-[3px] before:rounded-full before:bg-accent" : "text-mist active:bg-surface/50")}
              >
                <span className="relative">
                  <Icon aria-hidden className="size-5" />
                  {count > 0 && (
                    <span aria-hidden className="absolute -top-1.5 left-3 min-w-4 rounded-full bg-ink px-1 text-center text-[10px] font-semibold leading-4 text-on-accent tabular-nums">{count > 99 ? "99+" : count}</span>
                  )}
                </span>
                <span className="grid h-[2.1em] place-items-center text-center leading-[1.05]">{names[language].split(" ").map((w) => <span key={w} className="block">{w} </span>)}</span>
                {count > 0 && <span className="sr-only">{`, ${count} ${language === "fr" ? "nouvelles" : "new"}`}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
