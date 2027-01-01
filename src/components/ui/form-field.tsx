"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

/** Label + control + hint/error wrapper. Controls should set aria-invalid and aria-describedby={`${id}-error`}. */
export function FormField({ id, label, required, hint, error, className, children }: {
  id: string; label: string; required?: boolean; hint?: string; error?: string; className?: string; children: React.ReactNode;
}) {
  const tr = useT();
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {tr(label)}{required && <span className="ml-0.5 text-accent-ink" aria-hidden>*</span>}
        </label>
        {hint && !error && <span className="text-xs text-muted">{tr(hint)}</span>}
      </div>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className={cn("mt-1.5 flex items-start gap-1.5 text-xs text-danger")}>
          <AlertCircle className="mt-px size-3.5 shrink-0" /> {tr(error)}
        </p>
      )}
    </div>
  );
}