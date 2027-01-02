"use client";

import * as React from "react";
import { useT } from "@/lib/i18n/use-t";
import type { BlockItem } from "@/lib/landing/blocks";
import { cn } from "@/lib/utils";

/** The merchant taps the exact part each label speaks about. A label without a spot is shown as a simple line, never at random. */
export function PlacePoints({ items, src, onChange }: { items: BlockItem[]; src: string; onChange: (items: BlockItem[]) => void }) {
  const tr = useT();
  const [at, setAt] = React.useState(0);
  const named = items.slice(0, 3), pick = Math.min(at, named.length - 1);
  if (!src || !named.length) return null;
  const put = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!e.detail) return;
    const r = e.currentTarget.getBoundingClientRect(), pct = (v: number) => Math.round(Math.min(98, Math.max(2, v * 100)));
    onChange(items.map((x, n) => (n === pick ? { ...x, x: pct((e.clientX - r.left) / r.width), y: pct((e.clientY - r.top) / r.height) } : x)));
    const next = named.findIndex((x, n) => n !== pick && x.x === undefined);
    if (next >= 0) setAt(next);
  };
  return (
    <div>
      <p className="mb-2 text-sm">{tr("Choose a point, then tap the exact part of the product it speaks about.")}</p>
      <div className="mb-2 flex flex-wrap gap-2">{named.map((x, n) => <button key={n} type="button" aria-pressed={pick === n} onClick={() => setAt(n)} className={cn("min-h-11 rounded-full border px-4 text-sm font-medium", pick === n ? "border-accent bg-accent text-on-accent" : "border-line")}>{n + 1}. {x.title || tr("Point")}{x.x === undefined && " ○"}</button>)}</div>
      <button type="button" aria-label={tr("Place point {n}", { n: pick + 1 })} onClick={put} className="relative block w-full max-w-72 overflow-hidden rounded-field bg-cream">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="block w-full" />
        {named.map((x, n) => x.x !== undefined && <span key={n} aria-hidden className={cn("absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-xs font-bold", pick === n ? "bg-accent text-on-accent" : "bg-ink text-paper")} style={{ left: `${x.x}%`, top: `${x.y}%` }}>{n + 1}</span>)}
      </button>
    </div>
  );
}
