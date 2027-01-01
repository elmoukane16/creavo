"use client";

import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

export interface Choice<T> { value: T; label: string; hint?: string; disabled?: boolean }

/** Controlled single-choice chip group (radio semantics). */
export function ChoiceChips<T extends string | number>({ value, options, onChange, label, className }: {
  value: T; options: Choice<T>[]; onChange: (v: T) => void; label: string; className?: string;
}) {
  const tr = useT();
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => (
        <button
          key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} disabled={o.disabled} onClick={() => onChange(o.value)}
          className={cn(
            "rounded-full border px-3 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40",
            value === o.value ? "border-accent bg-accent text-on-accent" : "border-line hover:bg-cream",
          )}
        >
          {tr(o.label)}
          {o.hint && <span className={cn("ml-1.5 text-xs", value === o.value ? "text-on-accent" : "text-muted")}>{tr(o.hint)}</span>}
        </button>
      ))}
    </div>
  );
}