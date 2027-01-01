"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface DropdownProps {
  label: string;
  trigger: React.ReactNode;
  triggerClassName?: string;
  panelClassName?: string;
  children: (close: () => void) => React.ReactNode;
}

/** Minimal accessible popover menu: click to toggle, closes on outside click or Escape. */
export function Dropdown({ label, trigger, triggerClassName, panelClassName, children }: DropdownProps) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={triggerClassName}>
        {trigger}
      </button>
      {open && (
        <div role="menu" className={cn("absolute right-0 top-full z-50 mt-2 overflow-hidden rounded-card border border-line bg-raised shadow-lg", panelClassName)}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}