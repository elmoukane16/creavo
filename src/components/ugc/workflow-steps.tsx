"use client";

import { Check } from "lucide-react";
import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";

export interface WorkflowStep { id: string; label: string; done: boolean }

/** Horizontal step tracker that jumps to each section. */
export function WorkflowSteps({ steps }: { steps: WorkflowStep[] }) {
  const tr = useT();
  return (
    <nav aria-label={tr("Workflow")} className="-mx-4 mb-6 overflow-x-auto px-4 [scrollbar-width:none]! sm:mx-0 sm:px-0">
      <ol className="flex min-w-max gap-2">
        {steps.map((s, i) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
              className={cn("flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors hover:border-field-line", s.done ? "border-line bg-surface" : "border-line bg-cream/60 text-muted")}
            >
              <span className={cn("grid size-5 place-items-center rounded-full text-[11px] font-medium", s.done ? "bg-ink text-paper" : "bg-surface text-muted")}>
                {s.done ? <Check className="size-3" /> : i + 1}
              </span>
              {tr(s.label)}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}