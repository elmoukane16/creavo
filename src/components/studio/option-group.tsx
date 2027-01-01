"use client";

import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

/** Radio chips that work in server components and submit with the surrounding form. */
export function OptionGroup({ name, options, defaultValue, className }: {
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
  className?: string;
}) {
  const tr = useT();
  return (
    <div className={cn("flex flex-wrap gap-2", className)} role="radiogroup">
      {options.map((o) => (
        <label key={o.value} className="cursor-pointer">
          <input type="radio" name={name} value={o.value} defaultChecked={o.value === (defaultValue ?? options[0]?.value)} className="peer sr-only" />
          <span className="block rounded-full border border-line px-3 py-1.5 text-sm transition-colors hover:bg-cream peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
            {tr(o.label)}
          </span>
        </label>
      ))}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const tr = useT();
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-sm font-medium">{tr(label)}</span>
        {hint && <span className="text-xs text-muted">{tr(hint)}</span>}
      </div>
      {children}
    </div>
  );
}