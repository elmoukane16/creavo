"use client";

import { Minus, Plus } from "lucide-react";
import { MAX_QUANTITY } from "@/lib/shop/cart";
import { labels } from "@/lib/storefront/labels";
import type { PageLanguage } from "@/lib/storefront/types";

const step = "grid size-11 place-items-center rounded-lg hover:bg-cream disabled:opacity-40";

export function Stepper({ value, onChange, language, name }: { value: number; onChange: (n: number) => void; language: PageLanguage; /** Product name, read to people who cannot see the row. */ name: string }) {
  const t = labels[language];
  return (
    <div role="group" aria-label={`${t.quantity}: ${name}`} className="inline-flex items-center rounded-lg border border-muted/50">
      <button type="button" aria-label={t.less} disabled={value <= 1} onClick={() => onChange(value - 1)} className={step}><Minus className="size-4" /></button>
      <output aria-live="polite" className="w-8 text-center font-semibold tabular-nums">{value}</output>
      <button type="button" aria-label={t.more} disabled={value >= MAX_QUANTITY} onClick={() => onChange(value + 1)} className={step}><Plus className="size-4" /></button>
    </div>
  );
}
