"use client";

import { useT } from "@/lib/i18n/use-t";
import * as React from "react";
import { Card } from "@/components/ui/card";

export function StudioSection({ step, title, description, children }: { step: number; title: string; description?: string; children: React.ReactNode }) {
  const tr = useT();
  return (
    <Card id={`step-${step}`} className="scroll-mt-24 p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-paper">{step}</span>
        <div><h2 className="text-sm font-semibold">{tr(title)}</h2>{description && <p className="mt-0.5 text-sm text-muted">{tr(description)}</p>}</div>
      </div>
      {children}
    </Card>
  );
}