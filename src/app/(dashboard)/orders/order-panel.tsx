"use client";

import { useT } from "@/lib/i18n/use-t";
import * as React from "react";

const WIDE = "(min-width: 1360px)";
const subscribe = (changed: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};
/** True when the details fit beside the list. */
export const useWide = () => React.useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => false);

/**
 * Holds the order details: beside the list on wide screens, over it on smaller ones, the whole screen on phones.
 * `covered` steps aside for the edit and delete windows without losing a half-written note.
 */
export function OrderPanel({ wide, openId, covered, onClose, children }: {
  wide: boolean; openId: string | null; covered: boolean; onClose: () => void; children: React.ReactNode;
}) {
  const tr = useT();
  const dialog = React.useRef<HTMLDialogElement>(null);
  const aside = React.useRef<HTMLElement>(null);
  const show = !wide && openId !== null && !covered;

  React.useEffect(() => {
    const el = dialog.current;
    if (!el || !show) return;
    el.showModal();
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; el.close(); };
  }, [show]);
  React.useEffect(() => { (dialog.current ?? aside.current)?.scrollTo(0, 0); }, [openId]);

  if (wide) {
    return (
      <aside ref={aside} aria-label={tr("Order details")} className="sticky top-[84px] max-h-[calc(100dvh-84px-max(20px,var(--badge-space)))] min-w-0 overflow-y-auto rounded-card border border-line bg-surface shadow-xs [scrollbar-width:thin]">
        {children}
      </aside>
    );
  }
  return (
    <dialog
      ref={dialog} aria-label={tr("Order details")}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-surface text-ink backdrop:bg-ink/45 sm:w-[440px] sm:shadow-xl"
    >
      {openId !== null && children}
    </dialog>
  );
}
