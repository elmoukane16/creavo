"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  const tr = useT();
  return (
    <Link href="/" className={cn("flex items-center gap-2.5", className)} aria-label={tr("STORAVID home")}>
      <span className={"grid size-8 place-items-center rounded-lg bg-ink text-sm font-bold text-paper"}>
        <span>S<span className="text-accent">.</span></span>
      </span>
      <span className="text-[15px] font-bold tracking-[0.16em]">{tr("STORAVID")}</span>
    </Link>
  );
}
