"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useT } from "@/lib/i18n/use-t";
import { findNavItem, phoneTabs } from "@/config/nav";
import { useUnreadOrders } from "@/lib/commerce/unread";
import { useLanguage } from "@/lib/language";
import { cn } from "@/lib/utils";

/** The main pages in reach of the thumb on phones. The page you are on shows its name; the rest stay icons. */
export function TabBar() {
  const tr = useT();
  const current = findNavItem(usePathname())?.href;
  const unread = useUnreadOrders();
  const language = useLanguage();
  const still = useReducedMotion();

  return (
    // Only the bar itself takes taps, so the page beside it stays usable. It sits above Netlify's badge.
    <nav data-tab-bar aria-label={tr("Main pages")} className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,var(--badge-space))] z-30 flex justify-center px-2 lg:hidden">
      <ul className="pointer-events-auto flex items-center gap-0.5 max-[374px]:gap-0 rounded-card border border-line bg-menu p-1 shadow-lg shadow-black/50">
        {phoneTabs.map(({ href, tab: names, icon: Icon }) => {
          const tab = names[language];
          const active = href === current;
          const count = href === "/orders" ? unread : 0;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("relative flex h-11 min-w-11 items-center justify-center rounded-card px-3 max-[429px]:px-2.5 max-[389px]:text-[13px] max-[374px]:px-2 max-[374px]:text-xs text-sm font-semibold transition-colors", active ? "bg-surface text-ink before:absolute before:inset-x-3 before:top-0 before:h-[3px] before:rounded-full before:bg-accent" : "text-mist active:bg-surface/50")}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                <AnimatePresence initial={false}>
                  {active && (
                    <m.span
                      aria-hidden className="overflow-hidden whitespace-nowrap max-[359px]:hidden"
                      initial={{ width: 0, opacity: 0 }} animate={{ width: "auto", opacity: 1 }} exit={{ width: 0, opacity: 0 }}
                      transition={{ type: "spring", bounce: 0, duration: still ? 0 : 0.25 }}
                    >
                      <span className="pl-1.5">{tab}</span>
                    </m.span>
                  )}
                </AnimatePresence>
                <span className="sr-only">{tab}{count > 0 && `, ${count} ${language === "fr" ? "nouvelles" : "new"}`}</span>
                {count > 0 && (
                  <span aria-hidden className="absolute left-6 top-1 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] font-semibold leading-4 text-on-accent tabular-nums">{count > 99 ? "99+" : count}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
