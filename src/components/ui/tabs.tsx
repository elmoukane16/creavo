"use client";

import * as React from "react";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

export interface TabItem {
  id: string;
  label: string;
  content: React.ReactNode;
}

export function Tabs({ items, defaultId }: { items: TabItem[]; defaultId?: string }) {
  const tr = useT();
  const [active, setActive] = React.useState(defaultId ?? items[0]?.id);
  return (
    <div>
      <div role="tablist" className="flex gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-line">
        {items.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={active === t.id}
            onClick={() => setActive(t.id)}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors pointer-coarse:min-h-11",
              active === t.id ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {tr(t.label)}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="pt-6">
        {items.find((t) => t.id === active)?.content}
      </div>
    </div>
  );
}

/** Pill-style filter control. */
export function SegmentedFilter<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const tr = useT();
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-panel border border-line bg-field p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn(
            "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors pointer-coarse:min-h-11",
            value === o.value ? "bg-accent text-on-accent" : "text-muted hover:text-ink",
          )}
        >
          {tr(o.label)}
        </button>
      ))}
    </div>
  );
}