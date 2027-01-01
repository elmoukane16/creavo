"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { Badge } from "@/components/ui/badge";
import { aiTools, toolHref } from "@/config/ai-tools";

/** AI Generation Center: one card per tool, each deep-linking with ?product=<id>. */
export function AiToolGrid({ productId }: { productId: string }) {
  const tr = useT();
  return (
    <section aria-labelledby="tools">
      <h2 id="tools" className="text-lg font-semibold tracking-tight">{tr("AI generation center")}</h2>
      <p className="mb-5 mt-1 text-sm text-muted">{tr("Each tool opens with this product already selected.")}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {aiTools.map((t) => (
          <Link key={t.id} href={toolHref(t, productId)} className="group flex flex-col gap-4 rounded-card border border-line bg-surface p-5 transition-colors hover:border-field-line">
            <div className="flex items-center justify-between">
              <span className="grid size-10 place-items-center rounded-field bg-cream"><t.icon className="size-5 text-accent" /></span>
              <ArrowUpRight className="size-4 text-muted transition-colors group-hover:text-ink" />
            </div>
            <div className="flex-1"><p className="text-sm font-semibold">{tr(t.label)}</p><p className="mt-1 text-sm text-muted">{tr(t.description)}</p></div>
            <Badge tone="outline" className="self-start">{tr(t.output)}</Badge>
          </Link>
        ))}
      </div>
    </section>
  );
}