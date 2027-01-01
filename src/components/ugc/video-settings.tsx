"use client";

import { useT } from "@/lib/i18n/use-t";
import { Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { aspectRatios, backgrounds, durations } from "@/lib/ugc/options";
import type { BackgroundId } from "@/lib/ugc/types";
import { ChoiceChips } from "./choice-chips";
import type { DraftUpdate, UgcDraft } from "./draft";

export function VideoSettings({ draft, onChange }: { draft: UgcDraft; onChange: DraftUpdate }) {
  const tr = useT();
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-1.5 text-sm font-medium">{tr("Duration")}</p>
        <ChoiceChips label={tr("Duration")} value={draft.durationSec} onChange={(durationSec) => onChange({ durationSec })} options={durations.map((d) => ({ value: d, label: `${d}s` }))} />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">{tr("Aspect ratio")}</p>
        <ChoiceChips label={tr("Aspect ratio")} value={draft.aspectRatio} onChange={(aspectRatio) => onChange({ aspectRatio })} options={aspectRatios.map((a) => ({ value: a.value, label: a.label, hint: a.hint }))} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bg" className="mb-1.5 block text-sm font-medium">{tr("Background")}</label>
          <Select id="bg" value={draft.background} onChange={(e) => onChange({ background: e.target.value as BackgroundId })}>{backgrounds.map((b) => <option key={b.id} value={b.id}>{tr(b.label)}</option>)}</Select>
        </div>
        <div className="flex items-center justify-between rounded-field border border-line px-4">
          <div><p className="text-sm font-medium">{tr("Subtitles")}</p><p className="text-xs text-muted">{tr("Burn captions into the video")}</p></div>
          <Switch checked={draft.subtitles} onChange={(e) => onChange({ subtitles: e.target.checked })} aria-label={tr("Subtitles")} />
        </div>
      </div>
    </div>
  );
}