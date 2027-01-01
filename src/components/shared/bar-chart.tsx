"use client";

import { useT } from "@/lib/i18n/use-t";
import { formatCurrency } from "@/lib/utils";

export function BarChart({ data, currency }: { data: { label: string; value: number }[]; currency: string }) {
  const tr = useT();
  const max = Math.max(...data.map((d) => d.value));
  return (
    <div>
      <div className="flex h-48 items-end gap-1.5 sm:gap-2" role="img" aria-label={tr("Revenue over the last 14 days")}>
        {data.map((d, i) => (
          <div key={d.label} className="group relative flex h-full flex-1 items-end">
            <div
              className={i === data.length - 1 ? "w-full rounded-t-md bg-accent" : "w-full rounded-t-md bg-ink/85 transition-colors group-hover:bg-ink"}
              style={{ height: `${(d.value / max) * 100}%` }}
            />
            <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[11px] text-paper opacity-0 transition-opacity group-hover:opacity-100">
              {formatCurrency(d.value, currency)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2">
        {data.map((d, i) => (
          <span key={d.label} className="flex-1 text-center text-[10px] text-muted">
            {i % 2 === 0 ? tr(d.label) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}