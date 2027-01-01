"use client";

import { useT } from "@/lib/i18n/use-t";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface Crumb { label: string; href?: string }

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const tr = useT();
  return (
    <nav aria-label={tr("Breadcrumb")} className="mb-4">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
              {c.href && !last ? <Link href={c.href} className="inline-flex min-h-6 items-center hover:text-ink">{tr(c.label)}</Link> : <span aria-current={last ? "page" : undefined} className={last ? "max-w-[16rem] truncate text-ink" : ""}>{tr(c.label)}</span>}
              {!last && <ChevronRight className="size-3.5 shrink-0" aria-hidden />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}