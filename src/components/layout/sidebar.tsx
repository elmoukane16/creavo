"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck, Sparkles } from "lucide-react";
import { navGroups } from "@/config/nav";
import { useAccount } from "@/components/providers/account-provider";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { workspace } from "@/lib/data/account";
import { formatNumber } from "@/lib/utils";

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const account = useAccount();
  const signedIn = account?.signedIn ?? false;
  const remaining = signedIn ? account?.balance ?? 0 : workspace.creditsRemaining;
  const groups = account?.isOwner
    ? [...navGroups, { label: "Owner", items: [{ label: "AI usage", href: "/owner", icon: ShieldCheck }] }]
    : navGroups;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Logo />
      </div>

      <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-3 py-4" aria-label="Main">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-muted">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active ? "bg-cream text-ink" : "text-muted hover:bg-cream/60 hover:text-ink",
                      )}
                    >
                      {active && <span className="absolute left-0 top-2 h-5 w-0.5 rounded-full bg-accent" />}
                      <item.icon className={cn("size-[18px]", active ? "text-accent" : "text-muted group-hover:text-ink")} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="m-3 shrink-0 rounded-xl border border-line bg-cream/60 p-4 [@media(max-height:720px)]:hidden">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="size-4 text-accent" /> Credits
        </div>
        {account?.isOwner ? (
          <p className="mt-2 text-2xl font-semibold tracking-tight">&infin; Unlimited</p>
        ) : (
        <>
        <p className="mt-2 text-2xl font-semibold tracking-tight">{formatNumber(remaining)}</p>
        <p className="mb-3 text-xs text-muted">{signedIn ? "credits available" : `of ${formatNumber(workspace.creditsTotal)} this cycle`}</p>
        {!signedIn && <Progress value={(remaining / workspace.creditsTotal) * 100} />}
        <Button asChild size="sm" variant="outline" className="mt-4 w-full">
          <Link href="/billing" onClick={onNavigate}>Top up credits</Link>
        </Button>
        </>
        )}
      </div>
    </div>
  );
}