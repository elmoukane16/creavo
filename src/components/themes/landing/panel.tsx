"use client";

import * as React from "react";
import { X } from "lucide-react";

/**
 * The order form, risen from the bottom of the screen. It closes by sliding it down, with its button, with Escape or with the phone's
 * back key, and what was typed stays. It follows the part of the screen the keyboard leaves free, so no field hides behind it.
 */
export function Panel({ open, onClose, label, close, children }: { open: boolean; onClose: () => void; label: string; close: string; children: React.ReactNode }) {
  const box = React.useRef<HTMLDivElement>(null);
  const [drag, setDrag] = React.useState(0);
  const start = React.useRef<number | null>(null);
  const shut = React.useRef(onClose);
  /** One step is added to the history while the panel is open, so "back" closes it instead of leaving the page. */
  const step = React.useRef({ added: false, open: false });
  React.useEffect(() => { shut.current = onClose; });

  React.useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null, root = document.documentElement, view = window.visualViewport;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    setDrag(0);
    box.current?.focus({ preventScroll: true });
    const s = step.current;
    s.open = true;
    if (!s.added) { s.added = true; window.history.pushState(null, "", window.location.href); }
    const onBack = () => { s.added = false; shut.current(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") shut.current(); };
    const fit = () => { const el = box.current; if (!el || !view) return; el.style.bottom = `${Math.max(0, window.innerHeight - view.height - view.offsetTop)}px`; el.style.maxHeight = `${view.height - 12}px`; const field = document.activeElement; if (field instanceof HTMLInputElement && el.contains(field)) field.scrollIntoView({ block: "center" }); };
    fit();
    window.addEventListener("popstate", onBack); document.addEventListener("keydown", onKey); view?.addEventListener("resize", fit); view?.addEventListener("scroll", fit);
    return () => {
      window.removeEventListener("popstate", onBack); document.removeEventListener("keydown", onKey); view?.removeEventListener("resize", fit); view?.removeEventListener("scroll", fit);
      root.style.overflow = overflow;
      s.open = false;
      // Decided a moment later: when the panel is only being redrawn, its step stays.
      setTimeout(() => { if (!s.open && s.added) { s.added = false; window.history.back(); } });
      before?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  const end = () => { start.current = null; if (drag > 90) onClose(); else setDrag(0); };
  return (
    <div className="fixed inset-0 z-50">
      <div aria-hidden onClick={onClose} className="absolute inset-0 bg-black/60" />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} style={{ transform: drag ? `translateY(${drag}px)` : undefined }} className="absolute inset-x-0 bottom-0 mx-auto max-h-[calc(100dvh-0.75rem)] max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl bg-[var(--t-paper)] px-4 pb-[max(1rem,env(safe-area-inset-bottom),var(--badge-space))] outline-none">
        <div onPointerDown={(e) => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)); }} onPointerUp={end} onPointerCancel={end} className="sticky top-0 z-10 flex touch-none justify-center bg-[var(--t-paper)] py-3"><span aria-hidden className="h-1.5 w-12 rounded-full bg-[var(--muted)] opacity-50" /></div>
        <button type="button" aria-label={close} onClick={onClose} className="absolute right-3 top-2 z-10 grid size-11 place-items-center rounded-full bg-white"><X className="size-5" /></button>
        {children}
      </div>
    </div>
  );
}
