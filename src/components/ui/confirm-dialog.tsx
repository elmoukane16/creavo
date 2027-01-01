"use client";

import { useT } from "@/lib/i18n/use-t";
import * as React from "react";
import { Loader2, TriangleAlert } from "lucide-react";
import { Button } from "./button";

export function ConfirmDialog({ open, title, description, confirmLabel = "Delete", cancelLabel = "Cancel", busy, error, onConfirm, onCancel }: {
  open: boolean; title: string; description: React.ReactNode; confirmLabel?: string; cancelLabel?: string; busy?: boolean; error?: string | null;
  onConfirm: () => void; onCancel: () => void;
}) {
  const tr = useT();
  const cancelRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onCancel(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4 max-lg:pb-[max(1rem,var(--badge-space))]">
      <div className="absolute inset-0 bg-scrim" onClick={busy ? undefined : onCancel} aria-hidden />
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-desc" className="relative w-full max-w-md rounded-panel border border-line bg-surface p-6 shadow-xl">
        <span className="grid size-11 place-items-center rounded-full bg-danger-soft"><TriangleAlert className="size-5 text-danger" /></span>
        <h2 id="confirm-title" className="mt-4 text-base font-semibold">{title}</h2>
        <p id="confirm-desc" className="mt-1.5 text-sm text-muted">{description}</p>
        {error && <p role="alert" className="mt-3 text-sm text-danger">{tr(error)}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button ref={cancelRef} variant="outline" onClick={onCancel} disabled={busy}>{tr(cancelLabel)}</Button>
          <Button onClick={onConfirm} disabled={busy} className="bg-danger bg-none hover:bg-danger/85">
            {busy && <Loader2 className="animate-spin" />}{tr(confirmLabel)}
          </Button>
        </div>
      </div>
    </div>
  );
}