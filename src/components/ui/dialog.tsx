"use client";

import * as React from "react";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/** With `sheet`, phones show it as a panel rising from the bottom edge, in reach of the thumb. */
export function Dialog({ open, title, onClose, children, sheet, wide, closeLabel }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode; sheet?: boolean; wide?: boolean; closeLabel?: string }) {
  const tr = useT();
  const panel = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open || !sheet) return;
    // The page behind stays still, and the keyboard returns to where it was afterwards.
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => { document.body.style.overflow = overflow; before?.focus({ preventScroll: true }); };
  }, [open, sheet]);
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className={cn("fixed inset-0 z-[60] grid place-items-center p-4 max-lg:pb-[max(1rem,var(--badge-space))]", sheet && "max-sm:place-items-end max-sm:p-0")}>
      <div className="absolute inset-0 bg-scrim" onClick={onClose} aria-hidden />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={cn("outline-none relative max-h-[90dvh] max-lg:max-h-[min(90dvh,calc(100dvh-1rem-max(1rem,var(--badge-space))))] w-full overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-xl sm:p-6", wide ? "max-w-5xl" : "max-w-2xl", sheet && "max-sm:max-h-[88dvh] max-sm:max-w-none max-sm:rounded-b-none max-sm:rounded-t-panel max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom),var(--badge-space))]")}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label={closeLabel ?? tr("Close")} className="-mr-2 -mt-2"><X className="size-4" /></Button>
        </div>
        {children}
      </div>
    </div>
  );
}