"use client";

import { useT } from "@/lib/i18n/use-t";
import * as React from "react";
import { GlowTitle } from "./glow-title";

export function PageHeader({ title, description, actions, plain }: { title: string; /** For names the merchant chose. */ plain?: boolean; description?: string; actions?: React.ReactNode }) {
  const tr = useT();
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-4xl">{plain ? title : <GlowTitle>{tr(title)}</GlowTitle>}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted">{tr(description)}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}