"use client";

import Link from "next/link";
import { Clapperboard, FileText, ImageIcon, Plus, Rocket, ShoppingBag, Store } from "lucide-react";
import { isHidden } from "@/config/hidden";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/lib/i18n/use-t";
import { usePrefetch } from "@/lib/use-prefetch";
import { cn } from "@/lib/utils";

const actions = [
  { label: "Add product", href: "/products/new", icon: Plus },
  { label: "Launch a product", href: "/launch", icon: Rocket },
  { label: "View orders", href: "/orders", icon: ShoppingBag },
  { label: "Landing Pages", href: "/landing-pages", icon: FileText },
  { label: "My stores", href: "/stores", icon: Store },
  { label: "Create UGC video", href: "/ugc-studio", icon: Clapperboard },
  { label: "Create image ad", href: "/image-studio", icon: ImageIcon },
].filter((a) => !isHidden(a.href));

export function QuickActions() {
  const tr = useT();
  const prefetch = usePrefetch();
  return (
  <nav aria-label={tr("Quick actions")} className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2.5">
    {actions.map((a, i) => (
      <Link
        key={a.href} href={a.href} prefetch={prefetch}
        className={cn(
          "inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs text-center font-medium leading-tight sm:whitespace-nowrap min-[360px]:gap-2 min-[360px]:px-3 min-[360px]:text-[13px] transition-[color,background-color,border-color,filter] sm:min-h-[42px] sm:px-4 sm:text-sm",
          i === 0 ? "col-span-2 border-transparent bg-accent bg-(image:--primary) bg-origin-border text-on-accent hover:brightness-110" : "border-field-line hover:border-ink hover:bg-surface",
        )}
      >
        <a.icon className={cn("size-[18px] shrink-0", i > 0 && "text-muted")} /> {tr(a.label)}
      </Link>
    ))}
  </nav>
  );
}

export function DashboardLoading() {
  const tr = useT();
  return (
    <div role="status" aria-label={tr("Loading dashboard")} className="space-y-5">
      <Skeleton className="h-32 rounded-card" />
      <div className="grid gap-5 lg:grid-cols-5"><Skeleton className="h-72 lg:col-span-3 rounded-card" /><Skeleton className="h-72 lg:col-span-2 rounded-card" /></div>
      <Skeleton className="h-64 rounded-card" />
    </div>
  );
}

/** The dashboard before the merchant's figures are here. */
export const DashboardSkeleton = () => <div className="space-y-4 sm:space-y-5"><QuickActions /><DashboardLoading /></div>;
