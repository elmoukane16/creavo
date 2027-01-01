"use client";

import { useT } from "@/lib/i18n/use-t";
import { cn } from "@/lib/utils";
import { videoTypes } from "@/lib/ugc/options";
import type { VideoTypeId } from "@/lib/ugc/types";

export function VideoTypePicker({ value, onChange }: { value: VideoTypeId; onChange: (v: VideoTypeId) => void }) {
  const tr = useT();
  return (
    <div role="radiogroup" aria-label={tr("Video type")} className="grid gap-3 sm:grid-cols-2">
      {videoTypes.map((t) => (
        <button
          key={t.id} type="button" role="radio" aria-checked={value === t.id} onClick={() => onChange(t.id)}
          className={cn("rounded-card border p-4 text-left transition-colors", value === t.id ? "border-accent ring-1 ring-accent" : "border-line hover:border-field-line")}
        >
          <span className="block text-sm font-medium">{tr(t.label)}</span>
          <span className="mt-1 block text-xs text-muted">{tr(t.description)}</span>
        </button>
      ))}
    </div>
  );
}