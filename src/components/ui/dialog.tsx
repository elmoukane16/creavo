"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Button } from "./button";

export function Dialog({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4 max-lg:pb-[max(1rem,var(--badge-space))]">
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative max-h-[90dvh] max-lg:max-h-[min(90dvh,calc(100dvh-1rem-max(1rem,var(--badge-space))))] w-full max-w-2xl overflow-y-auto rounded-xl border border-line bg-white p-5 shadow-xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-base font-semibold">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" className="-mr-2 -mt-2"><X className="size-4" /></Button>
        </div>
        {children}
      </div>
    </div>
  );
}